# Firebase Authentication Migration — Frontend Documentation

**Repository:** `frontend/` (`dossier-frontend`, Next.js 14.2.35 App Router, JavaScript only)  
**Target Hosting:** Firebase App Hosting (`kumar-frontend`)  
**Backend API Target:** `https://kumar-backend-820425633351.europe-west1.run.app`

---

## 1. New & Changed Files

### New Files
| File | Purpose |
|---|---|
| `frontend/src/lib/firebase.js` | Singleton Firebase Client SDK initialization (`app`, `auth`), safe config validation (`isFirebaseClientConfigured`, `getFirebaseAuthInstance`). |
| `frontend/src/context/AuthContext.js` | Global React authentication provider wrapping `onAuthStateChanged(auth, ...)`, email/password login, registration onboarding, logout, password reset, and password change. |
| `frontend/src/components/auth/ProtectedRoute.js` | Client route guard blocking rendering until auth & Firestore profile load, redirecting unauthenticated sessions to `/` and enforcing optional `allowedRoles` RBAC. |
| `frontend/tests/firebase_auth_client.test.mjs` | Automated verification suite covering 10 frontend Firebase Auth & API client invariants. |

### Changed & Removed Files
| File | Change Summary |
|---|---|
| `frontend/src/app/layout.js` | Wrapped `{children}` inside `<AuthProvider>`. |
| `frontend/src/lib/api.js` | Direct Cloud Run / `NEXT_PUBLIC_API_URL` requests with `Authorization: Bearer <idToken>`, single 401 token-refresh retry, distinct 403 handling, removed `credentials: 'include'`, and added `fetchAuthorizedImageSrc()` for authenticated Firebase Storage image loading. |
| `frontend/src/app/page.js` | Migrated login to `signInWithEmailAndPassword` and registration to `createUserWithEmailAndPassword` + `POST /api/v1/auth/register` profile sync; preserved UI design/styling. |
| `frontend/src/components/ForgotPasswordModal.js` | Migrated password reset to Firebase `sendPasswordResetEmail(auth, email)`. |
| `frontend/src/components/ChangeCredentialsModal.js` | Migrated password update to Firebase `reauthenticateWithCredential` + `updatePassword`. |
| `frontend/src/components/me/ProfileModule.js` | Updated `"Bcrypt Protected"` security badge to `"Firebase Auth Protected"`. |
| `frontend/src/components/Header.js` | Updated logout button to invoke `AuthContext.logout()` (`signOut(auth)`). |
| `frontend/src/app/dashboard/page.js` | Wrapped `DashboardPage` with `<ProtectedRoute>`, consumed `userProfile` and `logout()` from `useAuth()`. |
| `frontend/src/app/sources/page.js` | Wrapped `SourcesPage` with `<ProtectedRoute>`. |
| `frontend/src/app/contacts/new/page.js` | Wrapped `NewContactPage` with `<ProtectedRoute>`. |
| `frontend/src/app/contacts/[id]/edit/page.js` | Wrapped `EditContactPage` with `<ProtectedRoute>`. |
| `frontend/src/components/people/PersonAvatar.js` | Uses `fetchAuthorizedImageSrc(photoUrl)` to resolve authenticated signed image URLs cleanly without cookies. |
| `frontend/src/components/ContactForm.js` | Uses `fetchAuthorizedImageSrc(photoUrl)` for uploaded preview rendering. |
| `frontend/next.config.mjs` | Removed `BACKEND_API_URL` reference; retained `/uploads/:path*` rewrite only when non-placeholder backend URL is configured. |
| `frontend/apphosting.yaml` | Replaced `BACKEND_API_URL` and added `NEXT_PUBLIC_FIREBASE_*` keys alongside `NEXT_PUBLIC_API_URL`. |
| `frontend/.env` & `frontend/.env.example` | Added `NEXT_PUBLIC_FIREBASE_*` keys (placeholders only; no invented credentials). |
| `frontend/src/app/api/[...path]/route.js` | **Removed** (obsolete cookie BFF proxy directory `src/app/api` deleted). |

---

## 2. Firebase Initialization (`src/lib/firebase.js`)

- Uses `firebase` `^13.5.0` (already installed in `frontend/package.json`).
- Singleton guard `getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)` ensures only one Firebase app instance is initialized.
- Exports `app`, `auth`, `isFirebaseClientConfigured()`, and `getFirebaseAuthInstance()`.
- Safely handles unset or placeholder `NEXT_PUBLIC_FIREBASE_*` values so static Next.js builds (`next build`) do not crash at import time, while runtime auth actions fail clearly if configuration is incomplete.
- Does not export Firestore (`db`) or Storage (`storage`) client SDK instances because client-side Firestore/Storage rules remain zero-trust deny-all (`allow read, write: if false;`), routing all CRM data through the Express API.

---

## 3. Authentication Provider, Login, Logout & Protected Routes

### Authentication Provider (`src/context/AuthContext.js`)
- Registers a single `onAuthStateChanged(auth, callback)` listener and cleans up via `return () => unsubscribe()`.
- Restores sessions across page refreshes by calling `GET /api/v1/auth/me` with the Firebase ID token.
- Prevents race conditions during `registerWithEmail` using `isAuthFlowInProgressRef` so `onAuthStateChanged` does not query `/auth/me` before `POST /api/v1/auth/register` creates the Firestore profile.
- Maps Firebase Auth error codes (`auth/invalid-email`, `auth/user-disabled`, `auth/user-not-found`, `auth/wrong-password`, `auth/invalid-credential`, `auth/too-many-requests`, `auth/network-request-failed`, `auth/requires-recent-login`) into friendly messages.

### Login & Registration (`src/app/page.js`)
- **Login:** Calls `loginWithEmail(email, password)` (`signInWithEmailAndPassword` → `GET /api/v1/auth/me` to verify active Firestore profile & roles) → `router.replace('/dashboard')`. Automatically redirects already-authenticated sessions to `/dashboard`.
- **Registration:** Calls `registerWithEmail({ email, password, username, mobile_no, name })` (`createUserWithEmailAndPassword` → `POST /api/v1/auth/register` with Bearer ID token). Signs out cleanly if Firestore onboarding fails.

### Logout (`AuthContext.logout`, `Header.js`, `dashboard/page.js`)
- Notifies `POST /api/v1/auth/logout` (clearing backend auth cache, optionally revoking refresh tokens if `revokeSessions: true`), then invokes Firebase `signOut(auth)` and redirects cleanly to `/`.

### Protected Routes (`src/components/auth/ProtectedRoute.js`)
- Used across `/dashboard` (and `/contacts` via `DashboardPage`), `/sources`, `/contacts/new`, and `/contacts/[id]/edit`.
- Displays a loading indicator while Firebase auth state settles, redirects unauthenticated users to `/`, displays explicit errors for disabled accounts or missing Firestore profiles, and enforces `allowedRoles`.

---

## 4. API Token Integration (`src/lib/api.js`)

- Calls `${NEXT_PUBLIC_API_URL}/api/v1/...` directly (zero `credentials: 'include'`, zero `localStorage` token storage).
- Waits for `auth.authStateReady()` and retrieves `await auth.currentUser.getIdToken(forceRefresh)` before attaching `Authorization: Bearer <FIREBASE_ID_TOKEN>`.
- Retries **once** (`retried = true`, forcing `getIdToken(true)`) if an API returns `401`; if the retry also returns `401`, calls `signOut(auth)` and redirects to `/`.
- Leaves `403` errors to surface directly without triggering token-refresh loops.
- `fetchAuthorizedImageSrc(pathOrUrl)` requests `?signed=true` with Bearer auth from `/api/v1/upload/files/:encodedPath` (with short-lived in-memory URL caching) so `<img src>` tags in `PersonAvatar.js` and `ContactForm.js` render private Firebase Storage files without cookies.

---

## 5. Environment Variables & Firebase Console Setup

Required variables in `frontend/.env` and Firebase App Hosting (`frontend/apphosting.yaml`):
- `NEXT_PUBLIC_API_URL=https://kumar-backend-820425633351.europe-west1.run.app`
- `NEXT_PUBLIC_FIREBASE_API_KEY` *(Required — copy from Firebase Console)*
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=dossier-293fc.firebaseapp.com`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID=dossier-293fc`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=dossier-293fc.firebasestorage.app`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` *(Required — copy from Firebase Console)*
- `NEXT_PUBLIC_FIREBASE_APP_ID` *(Required — copy from Firebase Console)*

**Exact Firebase Console Steps to Retrieve Missing Keys & Enable Provider:**
1. Open [Firebase Console](https://console.firebase.google.com/) → select project **dossier-293fc**.
2. Go to **Authentication** → **Sign-in method** → enable **Email/Password** and click **Save**.
3. Go to **Authentication** → **Settings** → **Authorized domains** → verify `kumar-frontend--dossier-293fc.us-east4.hosted.app` and `localhost` are listed.
4. Go to **Project Settings** (gear icon) → **General** → **Your apps** → select (or register) the Web App for `kumar-frontend`, copy `apiKey`, `messagingSenderId`, and `appId` into `frontend/.env` and `frontend/apphosting.yaml`.

---

## 6. Testing Results

- **`node frontend/tests/firebase_auth_client.test.mjs`:** **PASSED (10/10 checks)** — verified singleton initialization, Bearer header attachment, single 401 refresh retry, distinct 403/network error handling, Firebase error mappings, `onAuthStateChanged` cleanup, `ProtectedRoute` guard, login/register/reset/password-change flows, and removal of cookie proxy.
- **`npm --prefix frontend run build`:** **PASSED (`exit 0`, Next.js `14.2.35`)** — all pages (`/`, `/dashboard`, `/contacts`, `/contacts/new`, `/contacts/[id]`, `/contacts/[id]/edit`, `/sources`) compiled cleanly without errors; `/api/[...path]` removed.
- **`npm --prefix frontend run lint`:** **NOT VERIFIED** — ESLint is not pre-configured in `frontend/` (`next lint` prompts interactively to create `.eslintrc.json`).
- **Live Browser End-to-End Sign-In Test:** **PENDING MANUAL CONFIG** — requires populating real `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID` from Firebase Console and running `migrate_users_to_firebase_auth.js --execute`.

---

## 7. Deployment Instructions (Firebase App Hosting)

1. Populate `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID` in `frontend/apphosting.yaml` (and/or App Hosting Console environment config).
2. Confirm backend Cloud Run rollout has `CORS_ORIGIN` including `https://kumar-frontend--dossier-293fc.us-east4.hosted.app`.
3. Commit & push `frontend/` changes to the GitHub repository linked to Firebase App Hosting backend **`kumar-frontend`** (or trigger rollout after user approval).
