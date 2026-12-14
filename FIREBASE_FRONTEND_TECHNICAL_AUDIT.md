# Firebase App Hosting Frontend Technical Audit & Troubleshooting Report

**Target Repository:** `frontend/` (Dossier PRM Next.js Frontend)  
**Deliverable:** `frontend/FIREBASE_FRONTEND_TECHNICAL_AUDIT.md`  
**Audit Mode:** Strictly read-only repository inspection + non-destructive live HTTP endpoint probing  
**Target Environment Context (Reported by User & Observed):**
- **Firebase Project ID:** `dossier-293fc`
- **Frontend Firebase App Hosting URL:** `https://kumar-frontend--dossier-293fc.us-east4.hosted.app`
- **Backend Cloud Run URL:** `https://kumar-backend-820425633351.europe-west1.run.app`
- **Reported Build Logs:** Next.js `14.2.35`, Firebase Next.js adapter `14.0.21`, `NEXT_PUBLIC_API_URL=https://kumar-backend-820425633351.europe-west1.run.app` (`BUILD` & `RUNTIME`)

---

## 1. Executive Summary

### Overview of Findings
Inspection of the `frontend/` repository reveals a critical divergence between **what is committed in Git (`HEAD` commit `f62c744`)**, **what currently exists in the local workspace (uncommitted changes)**, and **how API requests are routed on the deployed Firebase App Hosting origin (`https://kumar-frontend--dossier-293fc.us-east4.hosted.app`)**:

1. **Why the Login Request Goes to the Frontend Hostname (`https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/login`):**
   - **Confirmed in Workspace Code (`frontend/src/lib/api.js`, lines 1–9):** `getBaseApiUrl()` unconditionally returns `''` (empty string) whenever `typeof window !== 'undefined'`. Consequently, `resolveApiUrl('/auth/login')` returns the **relative path** `'/api/v1/auth/login'`, intentionally forcing every browser request to hit the **frontend origin** rather than calling `NEXT_PUBLIC_API_URL` directly.
   - **Why This Exists:** The local workspace implements a **Same-Origin Backend-for-Frontend (BFF) Proxy** (`frontend/src/app/api/[...path]/route.js`, currently untracked in Git) to avoid third-party cookie restrictions between `*.hosted.app` and `*.run.app` when using `HttpOnly` `dossier_session` cookies.
   - **Legacy Git `HEAD` (`f62c744`) Behavior:** Even in Git `HEAD`, `frontend/src/lib/api.js` fell back to `''` (using `next.config.mjs` rewrites `/api/:path*`) whenever `NEXT_PUBLIC_API_URL` was absent or pointed to `localhost` at client build time.

2. **Live Probe Verification of Deployed Frontend vs. Local Workspace:**
   Non-destructive HTTP probes executed during this audit against `https://kumar-frontend--dossier-293fc.us-east4.hosted.app`:
   - `GET /` → `HTTP 200` (`text/html; charset=utf-8`, `server: envoy`).
   - `GET /api/v1/auth/me` → `HTTP 401` (`application/json`, `{"error":"Unauthorized: Authentication required"}`).
   - `POST /api/v1/auth/login` with `{}` → `HTTP 400` (`application/json`, `{"error":"Username/Email and password are required"}`).
   - `POST /api/v1/auth/login` with dummy non-existent user `audit_probe_nonexistent_user` → `HTTP 401` (`application/json`, `{"error":"Incorrect username or password"}`).
   - Direct `POST https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/login` with the same dummy user → `HTTP 401` (`application/json`, `{"error":"Incorrect username or password"}`).

   **Key Deduction from Live Probes:**  
   The frontend proxy path on `https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/login` **is currently reaching Cloud Run** for invalid/missing payloads (`400`/`401` JSON). Therefore, the browser error:
   - `POST https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/login` → `HTTP 500`
   - `Login error: Error: Request failed with status 500`
   occurs specifically because `apiFetch` (`frontend/src/lib/api.js:120–132`) emits `Request failed with status ${response.status}` **only when an HTTP 500 response either has a non-JSON / empty body (causing `response.json()` to fail silently into `{}`) or returns JSON lacking `.error` and `.message`**.
   
   This happens in two main scenarios:
   - **(Primary Runtime Suspect — Backend/Cloud Run):** During valid-user login (`POST /api/v1/auth/login` after user lookup succeeds — password verify, Firestore/DB access, JWT signing, or cookie setting), an unhandled error on Cloud Run or upstream proxy returns a non-JSON `500` (or JSON without `error`/`message`). *Requires backend inspection & Cloud Run runtime logs.*
   - **(Frontend / Hosting Config Suspect):** When Next.js rewrites (`next.config.mjs` in `f62c744`) or the App Router proxy (`src/app/api/[...path]/route.js` if deployed) hits `apphosting.yaml`'s uncommitted/placeholder `NEXT_PUBLIC_API_URL=https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`, or Next.js rewrites encounter an upstream rewrite error returning Next.js's default HTML/text `500 Internal Server Error`. Note also that `frontend/apphosting.yaml` is **untracked in Git** and still contains `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`, and `src/app/api/[...path]/route.js` is **untracked in Git**, meaning Firebase App Hosting CI/CD from GitHub cannot build the local workspace proxy setup unless committed and configured properly.

3. **Additional High-Priority Frontend Issues Found:**
   - **Uncommitted Local Workspace Changes (`git` drift):** `src/app/api/[...path]/route.js`, `apphosting.yaml`, `src/lib/api.js`, `next.config.mjs`, `src/app/page.js`, `src/app/dashboard/page.js`, and new modular UI directories are modified/untracked locally and NOT in `HEAD` (`f62c744`).
   - **Error Swallowing in `apiFetch` (`src/lib/api.js:120–133`):** Non-JSON 500/502 HTML or plain-text bodies are discarded in a silent `catch {}` block, making frontend proxy failures indistinguishable from Cloud Run crashes in browser logs.
   - **Unprotected Parse in `apiStreamFetch` (`src/lib/api.js:162`):** Calls `await response.json()` without `try/catch` on `!response.ok`.
   - **Missing `BACKEND_API_URL` in `apphosting.yaml`:** `src/app/api/[...path]/route.js` checks `BACKEND_API_URL` first, then `NEXT_PUBLIC_API_URL`, yet `apphosting.yaml` does not declare `BACKEND_API_URL` and currently holds `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`.
   - **No Server-Side Route Guard (`middleware.js` absent):** Protected routes (`/dashboard`, `/contacts`, `/sources`) rely entirely on client-side `401` redirects inside `apiFetch` / `useEffect`.

---

## 2. Current Application Architecture

| Layer | Implementation in Workspace | Deployment Target | Verification Status |
|---|---|---|---|
| **Framework & Language** | Next.js (`^14.2.3`, reported build `14.2.35`), React `^18.3.1`, JavaScript (CommonJS/ESM mix in Next.js App Router, zero TypeScript) | Firebase App Hosting (`kumar-frontend`, Next.js adapter `14.0.21`) | Verified in `frontend/package.json` & `package-lock.json` |
| **Routing Style** | Next.js App Router (`src/app/`) with client components (`'use client'`) for pages and one Node.js Route Handler proxy (`src/app/api/[...path]/route.js`) | Firebase App Hosting (`us-east4`) | Verified in `frontend/src/app/` |
| **Browser-to-API Topology (Workspace)** | Browser (`apiFetch` / `apiStreamFetch` / `apiUploadFile`) → Same-origin `/api/v1/*` → Next.js App Router BFF Proxy (`src/app/api/[...path]/route.js`) → Cloud Run Backend (`BACKEND_API_URL` or `NEXT_PUBLIC_API_URL`) | Frontend same-origin proxy → `https://kumar-backend-820425633351.europe-west1.run.app` | Verified in `src/lib/api.js` & `src/app/api/[...path]/route.js` |
| **Browser-to-API Topology (`git HEAD` `f62c744`)** | `getBaseApiUrl()` returns `NEXT_PUBLIC_API_URL` (direct CORS) if non-localhost, OR `''` (same-origin) + `next.config.mjs` `rewrites()` `/api/:path*` if `NEXT_PUBLIC_API_URL` missing/localhost | Direct cross-origin OR Next.js `rewrites()` | Verified via `git show HEAD:...` |
| **Authentication Mechanism** | Custom Express session via `HttpOnly` cookie (`dossier_session` inferred from backend usage; frontend has zero `localStorage`/`sessionStorage`/`document.cookie` token handling and zero Firebase Client SDK) | Cloud Run backend + Envoy/Next proxy cookie forwarding | Frontend verified; backend cookie attributes **Not verified - backend inspection required** |
| **Database & Storage** | Cloud Firestore & Firebase Storage (backend-managed); frontend renders images via `/api/v1/upload/files/...` or `/uploads/...` | Google Cloud Run (`dossier-293fc`) | Backend health reported by user; internals **Not verified - backend inspection required** |

```text
+-------------------------------------------------------------------------+
| Browser (https://kumar-frontend--dossier-293fc.us-east4.hosted.app)     |
|  - Page: src/app/page.js ('use client')                                 |
|  - Client: apiFetch('/auth/login', { credentials: 'include', ... })     |
|  - resolveApiUrl('/auth/login') -> '/api/v1/auth/login' (same-origin)   |
+------------------------------------+------------------------------------+
                                     | HTTPS POST /api/v1/auth/login
                                     | (Same-Origin to Firebase App Hosting)
                                     v
+-------------------------------------------------------------------------+
| Firebase App Hosting (Envoy + Next.js 14.2.35 Server / Adapter 14.0.21) |
|  [In Local Workspace]  src/app/api/[...path]/route.js (Node.js Proxy)   |
|  [In Git HEAD f62c744] next.config.mjs rewrites() -> /api/:path*        |
|  Target Base URL: BACKEND_API_URL || NEXT_PUBLIC_API_URL || localhost    |
+------------------------------------+------------------------------------+
                                     | HTTPS Proxy Forward
                                     v
+-------------------------------------------------------------------------+
| Cloud Run Backend (https://kumar-backend-820425633351.europe-west1.run.app)
|  - Express.js API (/api/v1/auth/login, /auth/me, /contacts, etc.)       |
|  - Firestore + Firebase Storage                                         |
|  (Backend code & runtime logs: Not verified - backend inspection req.)  |
+-------------------------------------------------------------------------+
```

---

## 3. Complete Frontend Project Structure

All active files in `frontend/` (excluding `.git/`, `node_modules/`, and `.next/`) were enumerated during inspection:

| Path | Purpose | Tracked in Git (`HEAD: f62c744`)? | Used / Referenced By |
|---|---|---|---|
| `frontend/.env` | Local env file setting `NEXT_PUBLIC_API_URL` | Gitignored | Next.js build & server runtime |
| `frontend/.gitignore` | Ignores `.env*`, `.next/`, `node_modules/`, `uploads/` | Modified (`M`) | Git |
| `frontend/apphosting.yaml` | Firebase App Hosting runtime/env config (currently has placeholder URL) | **Untracked (`??`)** | Firebase App Hosting (if committed) |
| `frontend/jsconfig.json` | Defines `@/*` → `./src/*` path alias | Tracked | Next.js compiler |
| `frontend/next.config.mjs` | Next.js config + `/uploads/:path*` rewrite (removed `/api/:path*` rewrite locally) | Modified (`M`) | Next.js server & build |
| `frontend/package.json` | Scripts (`dev`, `build`, `start`, `lint`) & deps (`next`, `react`, `react-dom`) | Modified (`M`) | npm / App Hosting builder |
| `frontend/package-lock.json` | Dependency lockfile (v3) | Tracked | npm ci |
| `frontend/postcss.config.js` | PostCSS plugins (`tailwindcss`, `autoprefixer`) | Tracked | Next.js CSS pipeline |
| `frontend/tailwind.config.js` | Tailwind content globs (`./src/...`) | Tracked | PostCSS / Tailwind |
| `frontend/src/app/globals.css` | Global CSS styles & CSS variables | Tracked | `src/app/layout.js` |
| `frontend/src/app/layout.js` | Root layout (`Plus Jakarta Sans` Google font, metadata, `globals.css`) | Tracked | All routes |
| `frontend/src/app/loading.js` | Route transition loading UI | Tracked | Next.js App Router |
| `frontend/src/app/page.js` | `/` Login & Register page (`use client`) | Modified (`M`) | Root entry / 401 redirect target |
| `frontend/src/app/api/[...path]/route.js` | Catch-all Node.js BFF proxy forwarding `/api/*` + rewriting cookies | **Untracked (`??`)** | Browser `apiFetch` / `apiUploadFile` |
| `frontend/src/app/dashboard/page.js` | `/dashboard` primary PRM workspace (`use client`) | Modified (`M`) | Post-login redirect target |
| `frontend/src/app/contacts/page.js` | `/contacts` wrapper rendering `DashboardPage` | Tracked | Direct `/contacts` navigation |
| `frontend/src/app/contacts/new/page.js` | `/contacts/new` new contact form page | Tracked | Contact creation route |
| `frontend/src/app/contacts/[id]/page.js` | `/contacts/[id]` redirects via `router.replace('/dashboard?contactId=...')` | Modified (`M`) | Legacy contact deep links |
| `frontend/src/app/contacts/[id]/edit/page.js` | `/contacts/[id]/edit` fetches single contact & renders `ContactForm` | Tracked | Edit contact route |
| `frontend/src/app/sources/page.js` | `/sources` CRUD management page for SOURCE tags | Tracked | Sources route |
| `frontend/src/lib/api.js` | Central API client (`resolveApiUrl`, `getImageUrl`, `apiFetch`, `apiStreamFetch`, `apiUploadFile`) | Modified (`M`) | All pages & components |
| `frontend/src/lib/intentRouter.js` | Natural language command router (Ask, Reminder, Tell Dossier) | **Untracked (`??`)** | `src/app/dashboard/page.js` |
| `frontend/src/lib/meetingParser.js` | Natural language meeting/reminder date & contact parser | **Untracked (`??`)** | `src/lib/intentRouter.js` |
| `frontend/src/components/ChangeCredentialsModal.js` | Modal for updating username/password (`PUT /auth/change-credentials`) | Tracked | Profile / Dashboard |
| `frontend/src/components/ContactForm.js` | Full contact create/edit form + photo upload + source tags | Tracked | `/contacts/new`, `/contacts/[id]/edit` |
| `frontend/src/components/ForgotPasswordModal.js` | 3-step OTP password reset flow (`forgot-password` → `verify-otp` → `reset-password`) | Tracked | `src/app/page.js` |
| `frontend/src/components/Header.js` | Legacy top navigation header with logout handler | Tracked | `/contacts/new`, `/contacts/[id]/edit`, `/sources` |
| `frontend/src/components/common/Icons.js` | Inline SVG icon components | **Untracked (`??`)** | Dashboard & conversation UI |
| `frontend/src/components/conversation/*` | `ActionStrip.js`, `AnswerCard.js`, `AppLayout.js`, `ChatThread.js`, `ConversationHeader.js`, `ConversationList.js`, `IdentitySelectionCard.js`, `MessageBubble.js`, `MessageComposer.js`, `ReminderCard.js`, `ReviewCard.js` | **Untracked (`??`)** | `/dashboard` conversation workspace |
| `frontend/src/components/me/ProfileModule.js` | User profile & credential management view | **Untracked (`??`)** | `/dashboard` "Me" tab |
| `frontend/src/components/people/*` | `ContactInfoSheet.js`, `NewContactModal.js`, `PeopleDirectory.js`, `PersonAvatar.js` | **Untracked (`??`)** | `/dashboard` "People" module |
| `frontend/src/components/todos/TodoModule.js` | Commitments/tasks completion & deletion UI | **Untracked (`??`)** | `/dashboard` "Todos" module |

*Note on Git Deletions in Local Workspace:* `.env.example`, `vercel.json`, and 13 legacy root components (`AddInteraction.js`, `AddRelationship.js`, `AddSourceModal.js`, `AskDossierBox.js`, `CommitmentsWidget.js`, `CommunicationStrip.js`, `EditInteractionModal.js`, `GlobalLoader.js`, `Navbar.js`, `Pagination.js`, `Sidebar.js`, `TellDossierInput.js`, `TellDossierReviewModal.js`) are marked deleted (`D`) locally relative to `HEAD` (`f62c744`).

---

## 4. `package.json` and Dependency Analysis

Inspected `frontend/package.json` (lines 1–22) and `frontend/package-lock.json` (lines 1–20):

| Field | Value | Notes |
|---|---|---|
| **Name / Version** | `dossier-frontend` / `1.0.0` | CommonJS/Next default (no `"type": "module"`) |
| **`dependencies`** | `next: ^14.2.3`, `react: ^18.3.1`, `react-dom: ^18.3.1` | Minimal footprint; Firebase App Hosting build logs report resolved `next@14.2.35` |
| **`devDependencies`** | `autoprefixer: ^10.6.1`, `postcss: ^8.5.29`, `tailwindcss: ^3.4.19` | CSS tooling only |
| **Scripts** | `dev: next dev`, `build: next build`, `start: next start`, `lint: next lint` | Standard Next.js lifecycle scripts |
| **HTTP Client Libraries** | **None (`axios` is NOT installed)** | All HTTP calls use native browser/Node `fetch()` via `src/lib/api.js` |
| **Firebase Client SDK** | **Not installed (`firebase` absent)** | Authentication is backend Express cookie auth, not Firebase Auth Client SDK |
| **Node Engine Pin (`engines`)** | **Not specified** | Firebase App Hosting defaults apply unless pinned |

---

## 5. API Configuration Audit

### Central Client (`frontend/src/lib/api.js`)
- **Zero `axios` Usage:** Verified across all files in `frontend/src/`. Every network request uses native `fetch()` wrapped in `apiFetch`, `apiStreamFetch`, or `apiUploadFile` (`src/lib/api.js`).
- **Base URL Resolution (`getBaseApiUrl()`, lines 1–9):**
  ```javascript
  function getBaseApiUrl() {
    const envUrl = process.env.NEXT_PUBLIC_API_URL;
    if (typeof window !== 'undefined') {
      // Proxy all browser requests via same-origin /api/v1/* so HttpOnly cookies
      // stick cleanly without cross-site third-party cookie restrictions.
      return '';
    }
    return (envUrl || 'http://localhost:5000').replace(/\/+$/, '');
  }
  ```
- **Endpoint URL Assembly (`resolveApiUrl(endpoint)`, lines 11–36):**
  - If `endpoint` starts with `http://` or `https://`, uses it directly.
  - Prepends `/api/v1` if missing (`!cleanEndpoint.startsWith('/api/v1')`).
  - When `base === ''` (all browser calls in workspace), returns `/api/v1/...` (relative URL on the **frontend origin**).
  - Forces `http://` to `https://` if `window.location.protocol === 'https:'` (unless localhost).
- **Image URL Resolution (`getImageUrl(pathOrUrl)`, lines 38–79):**
  - Converts `gs://<bucket>/<path>` or `users/...` into `/api/v1/upload/files/<path>`.
  - Strips `http://localhost:5000`, `http://127.0.0.1:5000`, or `process.env.NEXT_PUBLIC_API_URL` prefixes so image requests also route same-origin (`/api/v1/...` or `/uploads/...`).
- **Compare with Git `HEAD` (`f62c744`) `src/lib/api.js` (lines 1–12):**
  In `HEAD`, `getBaseApiUrl()` returned `''` ONLY when running on a non-localhost hostname **and** `(!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))`. Otherwise it returned `NEXT_PUBLIC_API_URL`.

### Section 4.A Summary Table: Frontend API Request Sites

| File | API Endpoint | HTTP Method | Base URL Source | Request Type |
|---|---|---|---|---|
| `src/app/page.js:48` | `/auth/login` | `POST` | `getBaseApiUrl()` → `''` (same-origin `/api/v1`) | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/page.js:104` | `/auth/register` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ForgotPasswordModal.js:50` | `/auth/forgot-password` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ForgotPasswordModal.js:77` | `/auth/verify-otp` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ForgotPasswordModal.js:113` | `/auth/reset-password` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ChangeCredentialsModal.js:32` | `/auth/change-credentials` | `PUT` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/dashboard/page.js:80` | `/auth/me` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/dashboard/page.js:386` | `/auth/logout` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/Header.js:12` | `/auth/logout` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/dashboard/page.js:81,255,327,410` | `/contacts` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/dashboard/page.js:122` | `/contacts/${personId}` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/contacts/[id]/edit/page.js:18` | `/contacts/${id}` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ContactForm.js:28` | `/contacts` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ContactForm.js:65` | `/contacts` or `/contacts/${contact.id}` | `POST` / `PUT` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/people/NewContactModal.js:48` | `/contacts` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/people/ContactInfoSheet.js:51` | `/contacts/${contact.id}` | `PUT` | `getBaseApiUrl()` → `''` | Dynamic `import('@/lib/api')` → `apiFetch` |
| `src/app/dashboard/page.js:82,256,328` | `/commitments` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/lib/intentRouter.js:97` | `/commitments` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/conversation/ReminderCard.js:39` | `/commitments` | `POST` | `getBaseApiUrl()` → `''` | Dynamic `import('@/lib/api')` → `apiFetch` |
| `src/components/todos/TodoModule.js:56` | `/commitments/${cm.id}` | `PATCH` | `getBaseApiUrl()` → `''` | Dynamic `import('@/lib/api')` → `apiFetch` |
| `src/components/todos/TodoModule.js:75` | `/commitments/${cmId}` | `DELETE` | `getBaseApiUrl()` → `''` | Dynamic `import('@/lib/api')` → `apiFetch` |
| `src/app/dashboard/page.js:83` | `/interactions` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/lib/intentRouter.js:66` | `/ask-dossier` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/lib/intentRouter.js:149` | `/tell-dossier/analyze` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/dashboard/page.js:302` | `/tell-dossier/commit` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/conversation/ReviewCard.js:81` | `/tell-dossier/commit` | `POST` | `getBaseApiUrl()` → `''` | Dynamic `import('@/lib/api')` → `apiFetch` |
| `src/app/sources/page.js:23` | `/sources` | `GET` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/sources/page.js:49` | `/sources` | `POST` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/sources/page.js:69` | `/sources/${editingId}` | `PUT` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/app/sources/page.js:90` | `/sources/${id}` | `DELETE` | `getBaseApiUrl()` → `''` | `apiFetch` (`fetch`, JSON, `credentials: 'include'`) |
| `src/components/ContactForm.js:44` | `/upload` | `POST` | `getBaseApiUrl()` → `''` | `apiUploadFile` (`fetch`, `FormData`, `credentials: 'include'`) |
| `src/components/ContactForm.js:79,497` & `src/components/people/PersonAvatar.js:55,60` | `/api/v1/upload/files/...` or `/uploads/...` | `GET` | `getImageUrl()` (strips backend origin → same-origin) | Browser `<img src>` / `<a href>` |
| `src/app/api/[...path]/route.js:5,66` | Upstream `/api/${path}` | All methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `HEAD`) | `process.env.BACKEND_API_URL \|\| process.env.NEXT_PUBLIC_API_URL \|\| 'http://localhost:5000'` | Server-side Node `fetch()` proxy |

---

## 6. Authentication Flow Analysis

1. **Mechanism:**
   - **HttpOnly Cookie Session (`dossier_session`):** Verified by code comment at `frontend/src/lib/api.js:105` (`Strictly use secure HttpOnly cookies (credentials: 'include') - no token in localStorage`), universal `credentials: 'include'` on `apiFetch` (`api.js:108`), `apiStreamFetch` (`api.js:154`), `apiUploadFile` (`api.js:224`), and `page.js:50`.
   - **No Bearer Tokens / No `localStorage` / No `sessionStorage` / No Firebase Client SDK:** Global search confirmed zero token storage in browser web storage or `document.cookie` manipulation.
   - **Client-Side User State:** `src/app/dashboard/page.js` stores the logged-in user object returned by `GET /auth/me` in React component state (`user` at `dashboard/page.js`).
2. **Credentials Transmission:**
   - `apiFetch` sets `credentials: 'include'` (`src/lib/api.js:108`).
   - Note: `src/app/page.js:50` redundantly passes `credentials: 'include'` inside options; because `apiFetch` spreads `...options` AFTER `credentials: 'include'`, callers passing custom options still retain `credentials: 'include'` unless explicitly overridden.
3. **Authentication Guard & Redirects:**
   - **No Next.js `middleware.js` / `middleware.ts`:** Route access is NOT guarded at the Next.js edge/server layer.
   - **Client-Side `401` Redirect (`handleUnauthorizedRedirect`, `src/lib/api.js:83–95`):** If any `apiFetch` or `apiStreamFetch` receives `response.status === 401` while `window.location.pathname` is neither `'/'` nor `'/login'`, it runs `window.location.href = '/'`.
   - **`dashboard/page.js` Fallback Redirect (`lines 80–113`):** On mount, runs `Promise.all([apiFetch('/auth/me'), apiFetch('/contacts').catch(()=>[]), ...])`. If `/auth/me` throws or returns falsy user, redirects `window.location.href = '/'`.
   - **Gap:** `apiUploadFile` (`src/lib/api.js:217–240`) does **not** call `handleUnauthorizedRedirect()` on `401`.
4. **Logout Flow:**
   - `src/app/dashboard/page.js:385–392` and `src/components/Header.js:11–18` call `POST /auth/logout` in `try/finally` and set `window.location.href = '/'`.

---

## 7. Login Request Flow (Step-by-Step Trace)

1. User submits login form in `src/app/page.js:40–72` (`handleLogin`).
2. `page.js:48` invokes:
   ```javascript
   const data = await apiFetch('/auth/login', {
     method: 'POST',
     credentials: 'include',
     body: JSON.stringify({
       username: username.trim(),
       password: password,
     }),
   });
   ```
3. Inside `apiFetch` (`src/lib/api.js:98`), `resolveApiUrl('/auth/login')` calls `getBaseApiUrl()`.
   - In the **local workspace**, `typeof window !== 'undefined'` returns `''`, producing relative URL `'/api/v1/auth/login'`.
   - In **`git HEAD` (`f62c744`)**, `getBaseApiUrl()` returned `''` if `NEXT_PUBLIC_API_URL` was missing or `localhost`, OR returned `https://kumar-backend-...run.app` if `NEXT_PUBLIC_API_URL` was correctly set at client build time.
4. Browser sends `POST https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/login` (same-origin request).
5. On the deployed Firebase App Hosting server:
   - **If `src/app/api/[...path]/route.js` is active:** Node route handler executes `proxyRequest(request, context)`, reads `BACKEND_API_URL || NEXT_PUBLIC_API_URL || 'http://localhost:5000'`, forwards request body and headers to `${backendBase}/api/v1/auth/login`, strips `Domain=` from upstream `Set-Cookie`, and forwards status/body back to the browser.
   - **If `git HEAD` (`f62c744`) `next.config.mjs` `rewrites()` is active:** Next.js internal rewrite proxies `/api/:path*` to `${NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/:path*`.
6. **Live Verification Result vs. User Error:**
   - Probing `POST https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/login` with empty JSON returned `400 {"error":"Username/Email and password are required"}` and with an unknown username returned `401 {"error":"Incorrect username or password"}`.
   - Therefore, when a **500** occurs on login in the browser (`Login error: Error: Request failed with status 500`), `apiFetch` (`api.js:120–132`) received `response.status === 500` AND failed to find `data.error` or `data.message` (most commonly because the 500 response body was HTML/text rather than JSON, or empty).
7. On success (`200` + `data.user`): `page.js:58–62` calls `setRedirecting(true)` and `router.replace('/dashboard')` (whereas `git HEAD` `f62c744` used `window.location.href = '/dashboard'`). Note that `router.replace('/dashboard')` does a soft client transition; if `Set-Cookie` was delayed or not accepted, `/dashboard`'s immediate `/auth/me` call returns `401` and bounces back to `/`.

---

## 8. Next.js Routing and Rewrite Analysis

Inspected `next.config.mjs` (workspace and `git HEAD` `f62c744`) and `src/app/api/[...path]/route.js`:

1. **Workspace `next.config.mjs` (lines 1–17):**
   ```javascript
   const nextConfig = {
     reactStrictMode: true,
     async rewrites() {
       const backendUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
       return [
         {
           source: '/uploads/:path*',
           destination: `${backendUrl}/uploads/:path*`,
         },
       ];
     },
   };
   ```
   - Notice `/api/:path*` rewrite was **removed** from `next.config.mjs` in the workspace because `src/app/api/[...path]/route.js` now intercepts `/api/...`.
   - **Risk in `next.config.mjs`:** If `NEXT_PUBLIC_API_URL` is `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL` or unset at build/config load time, `/uploads/:path*` rewrites fail! Also, `next.config.mjs` reads `process.env.NEXT_PUBLIC_API_URL` without falling back to `BACKEND_API_URL`.

2. **Git `HEAD` (`f62c744`) `next.config.mjs`:**
   - Contained **both** `/api/:path* -> ${backendUrl}/api/:path*` and `/uploads/:path* -> ${backendUrl}/uploads/:path*`.
   - If `NEXT_PUBLIC_API_URL` was missing during `next build` when `rewrites()` compiled `routes-manifest.json`, Next.js hardcoded `http://localhost:5000/api/:path*` into the production build artifact, causing App Hosting Next.js rewrites to fail with **HTML HTTP 500** on `/api/v1/auth/login`! (Wait: user logs say `NEXT_PUBLIC_API_URL` WAS set for `BUILD` and `RUNTIME`, and live probe currently reaches Cloud Run — proving the current active deployment DOES reach Cloud Run for `400`/`401` responses.)

3. **Workspace Dynamic Route Handler (`src/app/api/[...path]/route.js`, lines 1–113, UNTRACKED in Git):**
   - `export const runtime = 'nodejs';` and `export const dynamic = 'force-dynamic';`
   - Resolves backend URL at **request runtime** via:
     `process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'`
   - Buffers non-`GET`/non-`HEAD` body via `await request.arrayBuffer()`.
   - Rewrites `Set-Cookie` headers using `resHeaders.getSetCookie()` (Node 18.14+/20+), stripping `Domain=...` so cookies bind to the App Hosting frontend domain, and stripping `Secure` / converting `SameSite=None` → `SameSite=Lax` when client protocol is not HTTPS.
   - If `fetch(targetUrl)` throws a network error, explicitly returns `Response.json({ error: 'Backend proxy error: ...' }, { status: 502 })` (status `502`, NOT `500`).
   - **Important Consequence:** Because `route.js` returns `502` on proxy network failure, an HTTP `500` with `"Request failed with status 500"` arriving through `route.js` comes from an **upstream HTTP 500 non-JSON response** (from Cloud Run or an intermediate proxy) OR an **unhandled exception inside `route.js`** (e.g. `upstreamRes.arrayBuffer()` / header parsing crash yielding Next.js `500`), OR from an earlier deployment using `next.config.mjs` `rewrites()`.
   - **Proxy Risk on SSE/Streaming:** Because `route.js` reads the entire response with `await upstreamRes.arrayBuffer()` (`route.js:81`), any streaming endpoint (`apiStreamFetch`) would be buffered in memory rather than streamed chunk-by-chunk (note `apiStreamFetch` is exported in `src/lib/api.js` though currently uncalled by UI files).

4. **No `middleware.js` / `middleware.ts`, No Server Actions:** Confirmed absent across `frontend/`.

---

## 9. Environment Variables Audit

Inspected `frontend/.env`, `frontend/apphosting.yaml`, `frontend/next.config.mjs`, `frontend/src/lib/api.js`, and `frontend/src/app/api/[...path]/route.js`.

| Variable | Used in Which File(s) | Build / Runtime Usage | Public / Private | Required | Audit Findings |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | `next.config.mjs:6`, `src/lib/api.js:2,57`, `src/app/api/[...path]/route.js:5`, `.env:6`, `apphosting.yaml:17` | Build (client bundle + `next.config.mjs` rewrites) & Runtime (SSR + `[...path]` fallback) | Public (`NEXT_PUBLIC_`) | Yes | Workspace `.env` sets `https://kumar-backend-820425633351.europe-west1.run.app`; **HOWEVER** untracked `apphosting.yaml:18` sets placeholder `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`! |
| `BACKEND_API_URL` | `src/app/api/[...path]/route.js:5` | Runtime only (server-side proxy) | Private (server-only) | Recommended | Referenced in `[...path]/route.js:5` **but NOT declared in `.env` or `apphosting.yaml`**. |
| `NODE_ENV` | `apphosting.yaml:13` (and framework build/start lifecycle) | Build & Runtime | Standard | Auto-managed | Declared in `apphosting.yaml` (`BUILD`, `RUNTIME`). |

- **Missing / Deleted `.env.example`:** `.env.example` is deleted (`D`) in the local working tree.
- **No Exposed Secrets:** Only `NEXT_PUBLIC_API_URL` (a public backend URL) exists in `frontend/.env`. No Firebase Admin private keys, Gemini API keys, JWT secrets, or DB passwords exist in `frontend/`.

---

## 10. CORS and Cookie Analysis

1. **Frontend Configuration Observed:**
   - All `apiFetch`, `apiStreamFetch`, and `apiUploadFile` requests pass `credentials: 'include'` (`src/lib/api.js:108, 154, 224`).
   - Because workspace `src/lib/api.js:3–7` returns `''` in the browser, requests are **same-origin** (`https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/...`), avoiding browser cross-origin preflight/third-party cookie blocks entirely when the BFF proxy works cleanly.
   - In `git HEAD` (`f62c744`), if `NEXT_PUBLIC_API_URL` was used directly in the browser (cross-origin to `https://kumar-backend-820425633351.europe-west1.run.app`), browser requests **would be cross-origin**, requiring strict backend CORS headers AND `SameSite=None; Secure` cookies (which modern Safari/Chrome Privacy Sandbox frequently restrict as third-party cookies!).
   - Notice `src/app/api/[...path]/route.js:49–55` forwards the browser's `cookie`, `authorization`, `content-type`, `x-requested-with`, `accept`, etc. to Cloud Run server-to-server, and strips `Domain=` from `Set-Cookie` on return (`route.js:90–99`). Note: `route.js` does **not** forward `origin` or `referer` headers to Cloud Run, meaning backend CORS middleware treats proxy calls as non-browser/server-to-server requests (or origin-less requests).
2. **Backend CORS Requirements (If Browser Calls Cloud Run Directly):**
   - Must allow exact origin `https://kumar-frontend--dossier-293fc.us-east4.hosted.app` (never wildcard `*` when `credentials: true` is used).
   - Must set `Access-Control-Allow-Credentials: true`.
   - Must allow `Content-Type`, `Authorization`, `Cookie`, and methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
   - Backend actual CORS configuration in Cloud Run: **Not verified - backend inspection required.**

---

## 11. Firebase App Hosting Compatibility

Checked against Next.js `14.2.35` and Firebase Next.js adapter `14.0.21`:

| Aspect | Status / Findings | Compatibility Assessment |
|---|---|---|
| **Next.js / React Versions** | `next ^14.2.3` (deployed `14.2.35`), `react ^18.3.1`, `react-dom ^18.3.1` | Compatible with Firebase App Hosting adapter `14.0.21` |
| **`package.json` Scripts** | `build: next build`, `start: next start` | Compatible |
| **Dynamic Route Handler (`/api/[...path]`)** | `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` | Compatible, **BUT untracked in Git** (won't deploy until committed/pushed) |
| **`apphosting.yaml`** | Present locally with `minInstances: 0`, `concurrency: 80`, `memoryMiB: 512` | **Contains placeholder URL** `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL` & **untracked in Git** |
| **Static vs. Dynamic Routes** | All app pages (`/`, `/dashboard`, `/sources`, `/contacts/*`) are `'use client'` | Compatible |
| **Image Optimization (`next/image`)** | Uses standard `<img>` tags in `ContactForm.js:497` and `PersonAvatar.js:60` (no `next/image`) | Avoids `next/image` remotePatterns failures; relies on `/api/v1/upload/files/...` or `/uploads/...` proxy |
| **File Uploads** | Multipart `FormData` uploaded via `apiUploadFile` (`POST /api/v1/upload`) | If routed via `src/app/api/[...path]/route.js`, entire body is buffered via `request.arrayBuffer()`; App Hosting/Cloud Run 32MB request limits apply and large uploads consume proxy `512MiB` memory |
| **Next.js `rewrites()`** | `next.config.mjs` evaluates `NEXT_PUBLIC_API_URL` at build/startup time | Build-time dependency risk if env var is missing during `BUILD` |

---

## 12. Complete API Endpoint Inventory

All endpoints below use `credentials: 'include'` and resolve via `resolveApiUrl()` to relative `/api/v1/...` in the local workspace (`src/lib/api.js`):

### 1. Authentication
- `POST /api/v1/auth/login` — `src/app/page.js:48` — Public — Cookie session issued (`Set-Cookie` expected) — Relative (`/api/v1/auth/login`)
- `POST /api/v1/auth/register` — `src/app/page.js:104` — Public — Cookie session issued — Relative
- `GET /api/v1/auth/me` — `src/app/dashboard/page.js:80` — Authenticated (`HttpOnly` cookie) — Relative
- `POST /api/v1/auth/logout` — `src/app/dashboard/page.js:386`, `src/components/Header.js:12` — Authenticated (`HttpOnly` cookie) — Relative
- `POST /api/v1/auth/forgot-password` — `src/components/ForgotPasswordModal.js:50` — Public — Relative
- `POST /api/v1/auth/verify-otp` — `src/components/ForgotPasswordModal.js:77` — Public — Relative
- `POST /api/v1/auth/reset-password` — `src/components/ForgotPasswordModal.js:113` — Public — Relative
- `PUT /api/v1/auth/change-credentials` — `src/components/ChangeCredentialsModal.js:32` — Authenticated (`HttpOnly` cookie) — Relative

### 2. Dashboard / Commitments / Interactions / AI Dossier
- `GET /api/v1/commitments` — `src/app/dashboard/page.js:82,256,328` — Authenticated — Relative
- `POST /api/v1/commitments` — `src/lib/intentRouter.js:97`, `src/components/conversation/ReminderCard.js:39` — Authenticated — Relative
- `PATCH /api/v1/commitments/${cm.id}` — `src/components/todos/TodoModule.js:56` — Authenticated — Relative
- `DELETE /api/v1/commitments/${cmId}` — `src/components/todos/TodoModule.js:75` — Authenticated — Relative
- `GET /api/v1/interactions` — `src/app/dashboard/page.js:83` — Authenticated — Relative
- `POST /api/v1/ask-dossier` — `src/lib/intentRouter.js:66` — Authenticated — Relative
- `POST /api/v1/tell-dossier/analyze` — `src/lib/intentRouter.js:149` — Authenticated — Relative
- `POST /api/v1/tell-dossier/commit` — `src/app/dashboard/page.js:302`, `src/components/conversation/ReviewCard.js:81` — Authenticated — Relative

### 3. Contacts
- `GET /api/v1/contacts` — `src/app/dashboard/page.js:81,255,327,410`, `src/components/ContactForm.js:28` — Authenticated — Relative
- `GET /api/v1/contacts/${id}` — `src/app/dashboard/page.js:122`, `src/app/contacts/[id]/edit/page.js:18` — Authenticated — Relative
- `POST /api/v1/contacts` — `src/components/ContactForm.js:65`, `src/components/people/NewContactModal.js:48` — Authenticated — Relative
- `PUT /api/v1/contacts/${id}` — `src/components/ContactForm.js:65`, `src/components/people/ContactInfoSheet.js:51` — Authenticated — Relative

### 4. Sources
- `GET /api/v1/sources` — `src/app/sources/page.js:23` — Authenticated — Relative
- `POST /api/v1/sources` — `src/app/sources/page.js:49` — Authenticated — Relative
- `PUT /api/v1/sources/${editingId}` — `src/app/sources/page.js:69` — Authenticated — Relative
- `DELETE /api/v1/sources/${id}` — `src/app/sources/page.js:90` — Authenticated — Relative

### 5. Relationships & Standalone Interactions
- No direct standalone frontend endpoints for `/relationships` or `POST/PUT/DELETE /interactions` in the active modular UI; contact relationships/interactions are read via `/contacts/${id}` and `/interactions` and created via `/tell-dossier/analyze` + `/tell-dossier/commit` and `ContactForm.js`.

### 6. File Uploads & Image Retrieval
- `POST /api/v1/upload` — `src/components/ContactForm.js:44` (`apiUploadFile`, multipart `FormData`) — Authenticated (`HttpOnly` cookie) — Relative
- `GET /api/v1/upload/files/${path}` or `/uploads/...` — Generated by `getImageUrl()` in `src/lib/api.js:38–79`, consumed by `<img src>` in `ContactForm.js:497` and `PersonAvatar.js:60` — Authenticated (`HttpOnly` cookie if private backend route, sent automatically by browser on same-origin `<img>` requests) — Relative

---

## 13. Error Handling Analysis

1. **Silent JSON Parse Fallback Hides 500 Causes (`src/lib/api.js:120–132`):**
   ```javascript
   let data = {};
   try {
     data = await response.json();
   } catch {
     data = {};
   }

   if (!response.ok) {
     throw new Error(
       data?.error ||
       data?.message ||
       `Request failed with status ${response.status}`
     );
   }
   ```
   - **Impact:** Whenever the backend, Cloud Run Envoy proxy, or Next.js App Hosting proxy returns HTTP `500` with an HTML page, plain text (`Internal Server Error`), or empty body, `response.json()` fails silently. The caller (`src/app/page.js:65`) only sees `"Request failed with status 500"`, hiding `Content-Type`, response snippet, `x-correlation-id`, and whether the `500` came from Next.js/Envoy or Express.
2. **Unchecked `response.json()` in `apiStreamFetch` (`src/lib/api.js:161–164`):**
   - Line 162 calls `await response.json()` inside the `!response.ok` branch **without** a `try/catch` wrapper (unlike `apiFetch` at lines 120–125), so non-JSON error responses on streaming endpoints will throw a JSON syntax error rather than a clean HTTP error.
3. **Unchecked JSON Parse & Missing 401 Redirect in `apiUploadFile` (`src/lib/api.js:228–239`):**
   - `apiUploadFile` does not invoke `handleUnauthorizedRedirect()` on `401` and relies on `response.json()` fallback.
4. **Silent Swallowing on Dashboard (`src/app/dashboard/page.js:81–83, 255–256, 327–328`):**
   - `.catch(() => [])` swallows failures on `/contacts`, `/commitments`, and `/interactions` without surfacing degraded state to the user.

---

## 14. Security Audit

- **Secrets Exposure:** **None found** in `frontend/`. Only `NEXT_PUBLIC_API_URL` is in `.env` and `apphosting.yaml`. No hardcoded passwords, tokens, or Firebase Admin credentials exist.
- **Session Storage:** Secure pattern — zero tokens stored in `localStorage`, `sessionStorage`, or non-HttpOnly `document.cookie`. Relies exclusively on `credentials: 'include'`.
- **Cookie Security in Proxy (`src/app/api/[...path]/route.js:85–102`):**
  - Strips `Domain=` so cookies are host-locked to the frontend domain.
  - Only strips `Secure` / relaxes `SameSite=None` → `Lax` when `!isHttpsClient` (`x-forwarded-proto` / `request.url` is not `https:`). Over HTTPS in App Hosting, `Secure` is preserved.
  - **Risk:** `resHeaders.delete('content-length')` and `set-cookie` handling should be verified for multiple `Set-Cookie` headers; Node 20 `getSetCookie()` handles arrays properly.
- **Missing Server-Side Auth Middleware (`middleware.js` absent):**
  - Routes like `/dashboard`, `/sources`, `/contacts/new`, `/contacts/[id]/edit` render their React shells in the browser before `/auth/me` or resource fetch triggers a `401` redirect (`window.location.href = '/'`). While backend APIs remain gated (assuming backend auth checks pass), UI shells are briefly accessible unauthenticated.
- **Open Proxy Surface (`src/app/api/[...path]/route.js`):**
  - Acts as a thin pass-through for `/api/:path*` → `${backendBase}/api/:path*`. Should only forward expected `/api/v1/*` paths rather than arbitrary `/api/*` paths.

---

## 15. Identified Problems Summary

| ID | Severity | File / Area | Problem Description |
|---|---|---|---|
| **P1** | **Critical** | `src/lib/api.js`, `src/app/api/[...path]/route.js`, `next.config.mjs` | Same-origin proxying sends `/api/v1/auth/login` to the Firebase frontend host; real-user login returns non-JSON `HTTP 500` (`Request failed with status 500`), whereas invalid-user/empty probes reach Cloud Run and return `401`/`400` JSON. |
| **P2** | **Critical** | `frontend/apphosting.yaml` (L18) & Git status | `apphosting.yaml` AND `src/app/api/[...path]/route.js` AND refactored `src/lib/api.js` are **untracked/uncommitted in Git**, and `apphosting.yaml` still contains `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`. |
| **P3** | **High** | `src/lib/api.js:120–133` | `apiFetch` silently discards non-JSON response bodies on `500`/`502`, masking whether the `500` originated in Next.js/Envoy or Cloud Run Express. |
| **P4** | **High** | `next.config.mjs:5–15` | Only reads `NEXT_PUBLIC_API_URL` (ignoring `BACKEND_API_URL`), and `/uploads/:path*` rewrite still depends on `NEXT_PUBLIC_API_URL \|\| 'http://localhost:5000'` at build/server startup. |
| **P5** | **Medium** | `src/app/api/[...path]/route.js:5` | `BACKEND_API_URL` is checked first but missing from `apphosting.yaml`; also buffers `upstreamRes.arrayBuffer()` (breaking SSE streaming) and omits timeout handling (`AbortSignal.timeout`). |
| **P6** | **Medium** | `src/app/page.js:62` vs `dashboard/page.js:80` | Workspace switched post-login navigation from `window.location.href = '/dashboard'` (`HEAD`) to `router.replace('/dashboard')`. If cookie commitment lags or `SameSite` fails, `/dashboard` immediately redirects back to `/`. |
| **P7** | **Low** | `src/lib/api.js:162, 228` | `apiStreamFetch` lacks `try/catch` around error `response.json()`; `apiUploadFile` omits `handleUnauthorizedRedirect()` on `401`. |

---

## 16. Root Cause Investigation (10 Hypotheses Evaluated)

| # | Hypothesis | Classification | Evidence & Reasoning |
|---|---|---|---|
| **1** | `NEXT_PUBLIC_API_URL` is not being used | **Confirmed (Intentional in Workspace) / Ruled out (as Proxy URL in Deployed App)** | In workspace `src/lib/api.js:3–7`, browser calls intentionally ignore `NEXT_PUBLIC_API_URL` (`getBaseApiUrl()` returns `''`). However, live probes to `https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/me` (`401` JSON) and `/api/v1/auth/login` (`400`/`401` JSON) prove the deployed Next.js server **is** using `NEXT_PUBLIC_API_URL` server-side to reach Cloud Run. |
| **2** | Axios instance uses a relative URL | **Ruled out** | `axios` is **not installed** in `frontend/package.json` and zero `axios` imports exist in `frontend/src/`. The app uses native `fetch()` via `src/lib/api.js`, where `getBaseApiUrl()` returns `''` (relative `/api/v1/...`). |
| **3** | Login service bypasses the configured Axios instance | **Ruled out** | No Axios instance exists; `src/app/page.js:48` uses the standard `apiFetch('/auth/login', ...)` wrapper from `src/lib/api.js`. |
| **4** | Next.js rewrites route requests to the frontend domain | **Confirmed (for `git HEAD` `f62c744`) / Replaced by `[...path]` route in local workspace** | `src/lib/api.js` generates same-origin `/api/v1/auth/login` in the browser, so the browser sends the request to `https://kumar-frontend--dossier-293fc.us-east4.hosted.app`. In `git HEAD` `f62c744`, `next.config.mjs` `rewrites()` handled `/api/:path*`. In the local workspace, `src/app/api/[...path]/route.js` handles it instead. |
| **5** | An API route or proxy is returning HTTP 500 | **Likely / Requires runtime logs** | Because `apiFetch` printed `Request failed with status 500` (meaning non-JSON body or missing `error`/`message` field) while empty `{}` and unknown-user probes returned `400`/`401` JSON via the same URL, either **(a)** the Next.js rewrite / App Hosting layer failed intermittently or under specific payload/cookie conditions returning HTML 500, OR **(b)** the Cloud Run backend itself threw an unhandled non-JSON `500` when processing a **real** user login. Note: local workspace `src/app/api/[...path]/route.js` explicitly returns `502` (with `{ error }`) on `fetch()` failure, NOT `500`. |
| **6** | Backend CORS configuration is incorrect | **Ruled out (for current same-origin proxy path) / Not verified - backend inspection required (for direct calls)** | Browser requests currently hit the same origin (`kumar-frontend--dossier-293fc.us-east4.hosted.app`), so the browser does not enforce cross-origin CORS on `/api/v1/auth/login`. Backend CORS headers were not audited (outside frontend scope). |
| **7** | Credentials or cookies are not being transmitted | **Ruled out (for `/auth/login` request itself) / Requires backend inspection (for post-login `/auth/me`)** | `src/app/page.js:50` and `src/lib/api.js:108` pass `credentials: 'include'`. Cookie setting (`Set-Cookie`) happens in the `/auth/login` response; cookie failure would cause `401` on `/auth/me`, not `500` on `POST /auth/login`. |
| **8** | Login endpoint is incorrect | **Ruled out** | `POST /api/v1/auth/login` reaches Express and validates input: live probe returned `400 {"error":"Username/Email and password are required"}` and `401 {"error":"Incorrect username or password"}`. |
| **9** | Frontend and backend response formats are incompatible | **Confirmed (for non-JSON HTTP 500 error formatting) / Not verified for 200 payload** | `src/lib/api.js:120–132` expects JSON `{ error }` or `{ message }` on non-2xx responses; non-JSON `500` falls back to `"Request failed with status 500"`. Success payload compatibility (`data.user` check in `page.js:57`) requires backend inspection / live successful login check. |
| **10** | Server-side environment variables are missing | **Confirmed (in untracked `apphosting.yaml`) / Requires runtime logs (for deployed Cloud Run & App Hosting secrets)** | Workspace `apphosting.yaml:18` has placeholder `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL` and omits `BACKEND_API_URL`. Although the user's build log confirmed `NEXT_PUBLIC_API_URL` was set in the deployed build, backend server env vars (`JWT_SECRET`, `FIREBASE_*`, `NODE_ENV`, etc.) on Cloud Run require backend/runtime inspection. |

---

## 17. Recommended Fixes (Advisory Only — Not Applied)

### Fix 1: Configure Valid Backend URLs in `frontend/apphosting.yaml` (and Commit/Push Uncommitted BFF Proxy Files)
- **Problem Description:** `frontend/apphosting.yaml` still contains `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`, does not define `BACKEND_API_URL`, and both `apphosting.yaml` and `src/app/api/[...path]/route.js` are untracked in Git (so App Hosting CI/CD builds from GitHub won't include them).
- **Evidence:** `frontend/apphosting.yaml:15–19`; `git status` shows `?? apphosting.yaml`, `?? src/app/api/[...path]/route.js`, `M src/lib/api.js`, `M next.config.mjs`.
- **Exact File Path:** `frontend/apphosting.yaml`
- **Existing Implementation Summary:** Sets `NEXT_PUBLIC_API_URL` to placeholder `https://REPLACE_WITH_CLOUD_RUN_BACKEND_URL`; omits `BACKEND_API_URL`.
- **Recommended Implementation (Complete Corrected File):**
```yaml
runConfig:
  cpu: 1
  memoryMiB: 512
  minInstances: 0
  maxInstances: 10
  concurrency: 80

env:
  - variable: NODE_ENV
    value: production
    availability:
      - BUILD
      - RUNTIME
  - variable: BACKEND_API_URL
    value: https://kumar-backend-820425633351.europe-west1.run.app
    availability:
      - RUNTIME
  - variable: NEXT_PUBLIC_API_URL
    value: https://kumar-backend-820425633351.europe-west1.run.app
    availability:
      - BUILD
      - RUNTIME
```
- **Why Necessary:** Ensures server-side runtime proxy (`[...path]/route.js`) and `next.config.mjs` rewrites always resolve the real Cloud Run URL instead of falling back to `localhost:5000` or an unresolvable placeholder.
- **Redeployment Required:** **Frontend: Yes** (after committing to Git). **Backend: No.**

---

### Fix 2: Improve Error Parsing, Diagnostics & Timeout Handling in `frontend/src/lib/api.js`
- **Problem Description:** `apiFetch` swallows non-JSON error responses in `catch {}` and produces `"Request failed with status 500"`, hiding whether the 500 originated from Next.js/Envoy HTML or Cloud Run. `apiStreamFetch` lacks safe JSON parsing on error, and `apiUploadFile` skips `401` redirects.
- **Evidence:** `frontend/src/lib/api.js:120–133, 162, 228–239`.
- **Exact File Path:** `frontend/src/lib/api.js`
- **Recommended Replacement (Lines 118–137 of `apiFetch` and Lines 160–172 of `apiStreamFetch`):**
```javascript
  const contentType = response.headers.get('content-type') || '';
  let data = {};
  let rawText = '';

  try {
    rawText = await response.text();
    if (rawText && contentType.includes('application/json')) {
      data = JSON.parse(rawText);
    } else if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
    }
  } catch {
    data = {};
  }

  if (!response.ok) {
    const snippet = rawText
      ? rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
      : '';
    const errMsg =
      data?.error ||
      data?.message ||
      (snippet ? `HTTP ${response.status}: ${snippet}` : `Request failed with status ${response.status}`);
    throw new Error(errMsg);
  }
```
And for `apiStreamFetch` (`src/lib/api.js:160–167`):
```javascript
  if (!response.ok) {
    let errData = {};
    try {
      errData = await response.json();
    } catch {
      errData = {};
    }
    throw new Error(errData?.error || errData?.message || `Request failed with status ${response.status}`);
  }
```
And in `apiUploadFile` (`src/lib/api.js:228–230`), add `if (response.status === 401) { handleUnauthorizedRedirect(); }`.
- **Why Necessary:** Immediately surfaces the true non-JSON upstream response snippet (e.g., Next.js HTML error vs Cloud Run proxy/Express crash) in `Login error:` without leaking sensitive server stack traces in UI if kept concise, and fixes stream/upload edge cases.
- **Redeployment Required:** **Frontend: Yes.** **Backend: No.**

---

### Fix 3: Harden `frontend/src/app/api/[...path]/route.js` Proxy Error Reporting, Timeout, and Cookie Forwarding
- **Problem Description:** Currently, if `upstreamRes` returns an unhandled non-JSON `500` or if `request.arrayBuffer()` / header copying fails inside the route handler, the client either sees an opaque `500` or buffered non-JSON text. Furthermore, no upstream timeout is set and arbitrary `/api/*` paths (not just `/api/v1/*`) are proxied, plus `BACKEND_API_URL` falls back to `localhost:5000` in production if env vars are missing.
- **Evidence:** `frontend/src/app/api/[...path]/route.js:4–106`.
- **Exact File Path:** `frontend/src/app/api/[...path]/route.js`
- **Recommended Implementation (Complete Corrected File):**
```javascript
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getBackendBaseUrl() {
  const raw =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');
  return raw.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

function buildForwardHeaders(request) {
  const headers = new Headers();
  const forwardable = [
    'accept',
    'accept-language',
    'authorization',
    'cache-control',
    'content-type',
    'cookie',
    'pragma',
    'x-correlation-id',
    'x-requested-with',
  ];

  for (const name of forwardable) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }
  return headers;
}

async function proxyRequest(request, context) {
  const backendBase = getBackendBaseUrl();
  if (!backendBase || backendBase.includes('REPLACE_WITH_CLOUD_RUN_BACKEND_URL')) {
    return Response.json(
      { error: 'Frontend proxy misconfigured: BACKEND_API_URL / NEXT_PUBLIC_API_URL is missing or placeholder.' },
      { status: 500 }
    );
  }

  const resolvedParams = await context.params;
  const pathSegments = Array.isArray(resolvedParams?.path) ? resolvedParams.path : [];
  const joinedPath = pathSegments.map(encodeURIComponent).join('/');
  const url = new URL(request.url);
  const targetUrl = `${backendBase}/api/${joinedPath}${url.search}`;

  const method = request.method.toUpperCase();
  const fetchOptions = {
    method,
    headers: buildForwardHeaders(request),
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(60000),
  };

  if (method !== 'GET' && method !== 'HEAD') {
    const bodyBuffer = await request.arrayBuffer();
    if (bodyBuffer.byteLength > 0) {
      fetchOptions.body = bodyBuffer;
    }
  }

  let upstreamRes;
  try {
    upstreamRes = await fetch(targetUrl, fetchOptions);
  } catch (err) {
    console.error('[API Proxy] Upstream fetch error:', targetUrl, err?.message || err);
    return Response.json(
      { error: `Backend proxy error reaching Cloud Run: ${err?.message || 'Unknown error'}` },
      { status: 502 }
    );
  }

  const resHeaders = new Headers();
  upstreamRes.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie' || lower === 'content-encoding' || lower === 'content-length' || lower === 'transfer-encoding') {
      return;
    }
    resHeaders.set(key, value);
  });

  const isHttpsClient =
    request.headers.get('x-forwarded-proto') === 'https' ||
    url.protocol === 'https:';

  const rawCookies = typeof upstreamRes.headers.getSetCookie === 'function'
    ? upstreamRes.headers.getSetCookie()
    : [];

  for (const cookieStr of rawCookies) {
    let rewritten = cookieStr.replace(/;\s*Domain=[^;]*/gi, '');
    if (!isHttpsClient) {
      rewritten = rewritten
        .replace(/;\s*Secure/gi, '')
        .replace(/;\s*SameSite=None/gi, '; SameSite=Lax');
    }
    resHeaders.append('set-cookie', rewritten);
  }

  const responseBuffer = await upstreamRes.arrayBuffer();
  return new Response(responseBuffer, {
    status: upstreamRes.status,
    statusText: upstreamRes.statusText,
    headers: resHeaders,
  });
}

export async function GET(req, ctx) { return proxyRequest(req, ctx); }
export async function POST(req, ctx) { return proxyRequest(req, ctx); }
export async function PUT(req, ctx) { return proxyRequest(req, ctx); }
export async function PATCH(req, ctx) { return proxyRequest(req, ctx); }
export async function DELETE(req, ctx) { return proxyRequest(req, ctx); }
export async function OPTIONS(req, ctx) { return proxyRequest(req, ctx); }
export async function HEAD(req, ctx) { return proxyRequest(req, ctx); }
```
- **Why Necessary:** Fails fast with explicit JSON `{ error }` if backend env vars are missing in production instead of silently hitting `localhost:5000`, logs exact proxy fetch exceptions to App Hosting logs, and adds a 60s timeout guard.
- **Redeployment Required:** **Frontend: Yes.** **Backend: No.**

---

### Fix 4: Align `frontend/next.config.mjs` With `BACKEND_API_URL` Fallback for `/uploads/:path*`
- **Problem Description:** `next.config.mjs` ignores `BACKEND_API_URL` and silently falls back to `http://localhost:5000` even in production builds if `NEXT_PUBLIC_API_URL` isn't present during build config evaluation.
- **Evidence:** `frontend/next.config.mjs:5–15`.
- **Exact File Path:** `frontend/next.config.mjs`
- **Recommended Implementation:**
```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const raw =
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');
    const backendUrl = raw.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
    if (!backendUrl || backendUrl.includes('REPLACE_WITH_CLOUD_RUN_BACKEND_URL')) {
      return [];
    }
    return [
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
```
- **Redeployment Required:** **Frontend: Yes.** **Backend: No.**

---

### Fix 5: Harden Post-Login Cookie Navigation in `frontend/src/app/page.js` (Optional Diagnostic/Reliability Guard)
- **Problem Description:** Switching `window.location.href = '/dashboard'` (`git HEAD`) to `router.replace('/dashboard')` (`workspace`) performs an RSC/client navigation immediately after `POST /auth/login`. While normally fine on same-origin cookies, verifying cookie persistence via `/auth/me` or a hard navigation avoids race conditions if App Hosting/proxy caching ever interferes.
- **Evidence:** `frontend/src/app/page.js:58–62`.
- **Exact File Path:** `frontend/src/app/page.js`
- **Recommended Implementation:** Keep `router.replace('/dashboard')` ONLY if cookie persistence is confirmed on App Hosting, or verify `Set-Cookie` headers after fixing the backend 500 first. (No change required unless post-login redirect loop reappears.)
- **Redeployment Required:** **Frontend: Conditional.** **Backend: No.**

---

## 18. Exact Files Requiring Changes (When Applying Fixes)

1. `frontend/apphosting.yaml` — Replace placeholder URL, add `BACKEND_API_URL`, commit to Git.
2. `frontend/src/lib/api.js` — Preserve raw error text on non-JSON HTTP 500/502 responses; harden `apiStreamFetch` & `apiUploadFile`; commit to Git.
3. `frontend/src/app/api/[...path]/route.js` — Fail loudly on missing prod backend URL, add upstream fetch timeout & proxy error logging; commit to Git.
4. `frontend/next.config.mjs` — Align `/uploads/:path*` rewrite env resolution and prevent invalid placeholder rewrites; commit to Git.
5. **Backend (Cloud Run — Outside Frontend Repo):** Fix the unhandled HTTP 500 inside `POST /api/v1/auth/login` when processing valid/existing user credentials (**Requires backend inspection & Cloud Run logs**).

---

## 19. Deployment and Redeployment Instructions

1. **Check Cloud Run Backend Logs First:** Before rebuilding the frontend, inspect Google Cloud Run logs for `kumar-backend` (`europe-west1`) during the exact timestamp of a failing login attempt to identify the root cause of the `500` on `POST /api/v1/auth/login` (valid user path).
2. **Verify Backend Redeployment (If Backend Crash Found):** Fix and redeploy `kumar-backend` to Cloud Run; confirm `POST https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/login` with valid credentials returns `HTTP 200` + `Set-Cookie: dossier_session=...`.
3. **Commit Frontend Proxy & Config Changes:** Ensure `frontend/apphosting.yaml` (with real Cloud Run URL), `frontend/src/app/api/[...path]/route.js`, `frontend/src/lib/api.js`, and `frontend/next.config.mjs` are committed and pushed to the GitHub branch connected to Firebase App Hosting (`kumar-frontend`).
4. **Verify Firebase App Hosting Env Secrets/Vars:** Ensure `BACKEND_API_URL` and `NEXT_PUBLIC_API_URL` in Firebase App Hosting match `https://kumar-backend-820425633351.europe-west1.run.app` (`BUILD` and `RUNTIME`).
5. **Trigger Frontend Rollout:** Deploy/roll out Firebase App Hosting `kumar-frontend` and re-test against `https://kumar-frontend--dossier-293fc.us-east4.hosted.app`.

---

## 20. Post-Fix Testing Checklist

- [ ] `https://kumar-frontend--dossier-293fc.us-east4.hosted.app/` opens with HTTP 200 and zero console errors.
- [ ] Network tab confirms `POST /api/v1/auth/login` reaches backend cleanly through App Hosting proxy (or Cloud Run directly) without HTTP 500.
- [ ] Valid login returns HTTP 200 JSON `{ user: ... }` and Response Headers include `Set-Cookie: dossier_session=...; HttpOnly` without foreign `Domain=` mismatch.
- [ ] Incorrect password / unknown username returns HTTP 401 JSON `{"error": ...}` displayed cleanly in the UI without `Request failed with status 500`.
- [ ] Redirect to `/dashboard` succeeds without bouncing back to `/` (`GET /api/v1/auth/me` returns HTTP 200).
- [ ] Hard browser refresh (`F5`) on `/dashboard` preserves the authenticated session (`HttpOnly` cookie transmitted).
- [ ] Unauthenticated direct navigation to `/dashboard` or `/sources` redirects to `/` on `401`.
- [ ] `GET /api/v1/contacts`, `GET /api/v1/commitments`, `GET /api/v1/interactions`, and `GET /api/v1/sources` return HTTP 200 and populate dashboard/directory data from Firestore.
- [ ] Creating/updating a contact and uploading a profile image (`POST /api/v1/upload`) succeeds and renders via `getImageUrl()` without broken images.
- [ ] Ask Dossier (`POST /api/v1/ask-dossier`) and Tell Dossier (`POST /api/v1/tell-dossier/analyze`, `/commit`) succeed without timeouts or 500 errors.
- [ ] Logout (`POST /api/v1/auth/logout`) clears `dossier_session` cookie and redirects to `/`, and subsequent `/auth/me` returns HTTP 401.
- [ ] Zero CORS errors in browser DevTools Console.

---

## 21. Remaining Unknowns and Required Backend Evidence

Because this task strictly audited the `frontend/` repository (and performed only unauthenticated non-destructive HTTP probes on live endpoints), the following items are **Not verified - backend inspection required** or **Requires runtime logs**:

1. **Cloud Run `kumar-backend` Logs for Valid Login `500` (`Requires runtime logs`):** Why `POST /api/v1/auth/login` succeeds in returning `400` and `401` JSON for empty/non-existent users via the frontend proxy, yet returns a `500` when a real user attempts to log in.
2. **Backend `POST /api/v1/auth/login` Controller & Firestore/Bcrypt/JWT Implementation (`Not verified - backend inspection required`):** Exact runtime behavior after user lookup (e.g., Firestore index/query/credential error, password comparison error, `JWT_SECRET` env var missing on Cloud Run, or cookie signing error).
3. **Firebase App Hosting Server Logs (`Requires runtime logs`):** Whether the live deployed revision on `kumar-frontend--dossier-293fc.us-east4.hosted.app` is built from Git `HEAD` (`f62c744` using `next.config.mjs` `rewrites()`) or includes the untracked `[...path]/route.js` BFF proxy, and whether any Next.js runtime errors occur during `/api/v1/auth/login`.
4. **Backend CORS & `Set-Cookie` Header Flags (`Not verified - backend inspection required`):** Exact `cors()` allowed origins/credentials and exact `res.cookie('dossier_session', ...)` flags (`SameSite`, `Secure`, `HttpOnly`, `Domain`) emitted by Cloud Run.
5. **Backend Route Compatibility for `PATCH /commitments/:id`, `/upload/files/*`, and `/sources` (`Not verified - backend inspection required`):** Confirmation that every frontend endpoint in Section 12 matches the deployed Cloud Run Express router paths and response schemas.
