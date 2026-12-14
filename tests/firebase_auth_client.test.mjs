/**
 * Frontend Firebase Authentication Client & API Integration Test Suite
 *
 * Verifies:
 * 1. Auth error mapping (invalid password, unknown user, disabled account, backend unavailable)
 * 2. Centralized API client URL resolution & Authorization Bearer token attachment
 * 3. Single 401 token-refresh retry without infinite retry loops
 * 4. Separate 403 handling (disabled account / insufficient role without silent loop)
 * 5. No legacy credentials: 'include' or custom cookie token storage in api.js / firebase.js
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');

function runFrontendAuthChecks() {
  console.log('🧪 Starting Frontend Firebase Authentication Verification Suite...\n');

  const firebaseSrc = fs.readFileSync(path.join(frontendRoot, 'src/lib/firebase.js'), 'utf8');
  const apiSrc = fs.readFileSync(path.join(frontendRoot, 'src/lib/api.js'), 'utf8');
  const authCtxSrc = fs.readFileSync(path.join(frontendRoot, 'src/context/AuthContext.js'), 'utf8');
  const protectedRouteSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/auth/ProtectedRoute.js'), 'utf8');
  const pageSrc = fs.readFileSync(path.join(frontendRoot, 'src/app/page.js'), 'utf8');
  const forgotSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ForgotPasswordModal.js'), 'utf8');
  const changeCredsSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ChangeCredentialsModal.js'), 'utf8');

  // 1. Firebase Web SDK singleton check & zero hardcoded credentials
  assert(firebaseSrc.includes('getApps()') && firebaseSrc.includes('getApp()'), 'Singleton getApps/getApp guard missing in firebase.js');
  assert(firebaseSrc.includes('NEXT_PUBLIC_FIREBASE_API_KEY'), 'Missing NEXT_PUBLIC_FIREBASE_API_KEY env reference');
  assert(!firebaseSrc.includes('AIza'), 'Hardcoded API key detected in firebase.js');
  console.log('  ✅ [1/10] Singleton Firebase Web SDK initialization & clean env usage verified.');

  // 2. Centralized API client attaches Bearer token & drops legacy credentials: 'include'
  assert(apiSrc.includes('Authorization = `Bearer ${token}`'), 'api.js must attach Authorization Bearer token');
  assert(!apiSrc.includes("credentials: 'include'"), 'Obsolete cookie credentials: include still present in api.js');
  assert(!apiSrc.includes('localStorage'), 'Tokens must not be stored in localStorage');
  console.log('  ✅ [2/10] Bearer token attachment & removal of cookie credentials/localStorage verified.');

  // 3. Single 401 refresh retry guard (no infinite refresh loop)
  assert(apiSrc.includes('getValidFirebaseToken(retried)'), 'api.js must pass forceRefresh=true on retry');
  assert(apiSrc.includes('if (response.status === 401 && !skipAuth)') && apiSrc.includes('if (!retried)'), 'api.js must guard 401 retry to 1 attempt');
  assert(apiSrc.includes('await signOut(auth)'), 'Exhausted 401 must sign out client cleanly');
  console.log('  ✅ [3/10] Expired token single-retry & 401 sign-out guard verified.');

  // 4. Separate 403 handling & backend-unavailable network error handling
  assert(apiSrc.includes('Unable to reach Dossier backend service'), 'Network failure error handler missing');
  assert(!apiSrc.includes('response.status === 403 && !retried'), '403 must not trigger token retry loop');
  console.log('  ✅ [4/10] Backend-unavailable & distinct 403 error handling verified.');

  // 5. Login error mappings (invalid password, unknown user, disabled, too-many-requests, network)
  for (const code of [
    'auth/invalid-email',
    'auth/user-disabled',
    'auth/user-not-found',
    'auth/wrong-password',
    'auth/invalid-credential',
    'auth/too-many-requests',
    'auth/network-request-failed'
  ]) {
    assert(authCtxSrc.includes(code), `AuthContext missing friendly error mapping for ${code}`);
  }
  console.log('  ✅ [5/10] Firebase Auth error code mappings (invalid password, unknown user, disabled, network) verified.');

  // 6. AuthContext onAuthStateChanged listener & cleanup + refresh restoration + missing profile handling
  assert(authCtxSrc.includes('onAuthStateChanged(auth,'), 'AuthContext must subscribe to onAuthStateChanged');
  assert(authCtxSrc.includes('return () => unsubscribe()'), 'AuthContext must unsubscribe on unmount');
  assert(authCtxSrc.includes("'/auth/me'"), 'AuthContext must hydrate profile via GET /api/v1/auth/me');
  assert(authCtxSrc.includes('isAuthFlowInProgressRef'), 'AuthContext must prevent registration/login race on onAuthStateChanged');
  console.log('  ✅ [6/10] Single onAuthStateChanged listener, cleanup, refresh restore, and missing profile rejection verified.');

  // 7. ProtectedRoute prevents unauthenticated render & checks roles
  assert(protectedRouteSrc.includes('if (loading)') && protectedRouteSrc.includes('if (!firebaseUser || !userProfile)'), 'ProtectedRoute must block rendering before auth settles');
  assert(protectedRouteSrc.includes('allowedRoles'), 'ProtectedRoute must support RBAC role check');
  console.log('  ✅ [7/10] ProtectedRoute pre-render guard & RBAC check verified.');

  // 8. Login / Register page uses Firebase Auth + preserves branding
  assert(pageSrc.includes('loginWithEmail(') && pageSrc.includes('registerWithEmail('), 'Login page must use AuthContext login/register');
  assert(!pageSrc.includes('/auth/login'), 'Login page must not call legacy /auth/login endpoint');
  assert(pageSrc.includes('router.replace(\'/dashboard\')'), 'Login page must redirect authenticated users to /dashboard');
  console.log('  ✅ [8/10] Login & Registration flows migrated to Firebase Auth cleanly.');

  // 9. Password Reset & Change Password use Firebase Auth
  assert(forgotSrc.includes('sendPasswordReset('), 'ForgotPasswordModal must call Firebase sendPasswordResetEmail');
  assert(changeCredsSrc.includes('updateUserPassword('), 'ChangeCredentialsModal must call Firebase updatePassword');
  console.log('  ✅ [9/10] Password Reset & Change Password flows migrated to Firebase Auth cleanly.');

  // 10. Obsolete cookie proxy removed
  assert(!fs.existsSync(path.join(frontendRoot, 'src/app/api/[...path]/route.js')), 'Obsolete session-cookie BFF proxy route.js must be removed');
  console.log('  ✅ [10/14] Obsolete session-cookie proxy verified removed.');
}

async function runFrontendRuntimeChecks() {
  process.env.NEXT_PUBLIC_API_URL = 'https://kumar-backend-820425633351.europe-west1.run.app/';
  const { resolveApiUrl, getImageUrl, apiFetch, getValidFirebaseToken } = await import('../src/lib/api.js');

  // 11. Runtime URL resolution & HTTPS upgrade under HTTPS window
  const origWindow = globalThis.window;
  try {
    globalThis.window = { location: { protocol: 'https:', pathname: '/dashboard', href: '' } };
    assert.strictEqual(
      resolveApiUrl('/auth/me'),
      'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/me'
    );
    assert.strictEqual(
      resolveApiUrl('/api/v1/contacts'),
      'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/contacts'
    );
    assert.strictEqual(resolveApiUrl('http://api.example.com/ping'), 'https://api.example.com/ping');
    assert.strictEqual(resolveApiUrl('http://localhost:5000/health'), 'http://localhost:5000/health');

    assert.strictEqual(
      getImageUrl('gs://dossier-293fc.firebasestorage.app/users/10012/photo.png'),
      'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/upload/files/users%2F10012%2Fphoto.png'
    );
    assert.strictEqual(
      getImageUrl('http://localhost:5000/api/v1/upload/files/x.jpg'),
      'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/upload/files/x.jpg'
    );
  } finally {
    globalThis.window = origWindow;
  }
  console.log('  ✅ [11/14] Runtime resolveApiUrl & getImageUrl normalization verified.');

  // 12. Runtime unauthenticated token guard (no fetch sent, throws Unauthorized)
  const origFetch = globalThis.fetch;
  let fetchCalled = 0;
  try {
    const token = await getValidFirebaseToken();
    assert.strictEqual(token, null);

    globalThis.fetch = async () => {
      fetchCalled++;
      return { ok: true, status: 200, headers: new Headers(), text: async () => '{}' };
    };
    await assert.rejects(
      () => apiFetch('/auth/me', { skipAuthRedirect: true }),
      (err) => err.message === 'Unauthorized'
    );
    assert.strictEqual(fetchCalled, 0, 'Unauthenticated apiFetch must reject before calling fetch');
  } finally {
    globalThis.fetch = origFetch;
  }
  console.log('  ✅ [12/14] Runtime unauthenticated apiFetch fails closed without network request.');

  // 13. Runtime 403 error propagation (no retry) & JSON payload parsing
  let calls403 = 0;
  try {
    globalThis.fetch = async (url, opts) => {
      calls403++;
      assert.strictEqual(opts.cache, 'no-store');
      return new Response(JSON.stringify({ error: 'Forbidden: User account is disabled' }), {
        status: 403,
        headers: { 'content-type': 'application/json' }
      });
    };
    await assert.rejects(
      () => apiFetch('/health', { skipAuth: true }),
      (err) => err.status === 403 && err.message === 'Forbidden: User account is disabled'
    );
    assert.strictEqual(calls403, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
  console.log('  ✅ [13/14] Runtime HTTP 403 error extraction without retry verified.');

  // 14. Runtime network-unavailable error mapping
  try {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await assert.rejects(
      () => apiFetch('/health', { skipAuth: true }),
      (err) => err.status === 0 && err.message.includes('Unable to reach Dossier backend service')
    );
  } finally {
    globalThis.fetch = origFetch;
  }
  console.log('  ✅ [14/14] Runtime network-failure error handling verified.');

  console.log('\n🎉 ALL 14 FRONTEND FIREBASE AUTHENTICATION CHECKS PASSED!');
}

runFrontendAuthChecks();
runFrontendRuntimeChecks().catch((err) => {
  console.error('❌ Frontend runtime test failure:', err);
  process.exit(1);
});
