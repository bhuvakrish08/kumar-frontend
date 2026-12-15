/**
 * Frontend Firebase Authentication, Same-Origin Proxy & API Client Verification Suite (MOCKED)
 *
 * Verifies:
 * 1. Zero custom JWT / cookie-session references (dossier_session, dossier_refresh, auth/refresh)
 * 2. Zero Firebase Admin secrets in frontend/src or frontend/apphosting.yaml
 * 3. firebase.js singleton initialization, browserLocalPersistence, and missing env checks
 * 4. AuthContext onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail
 * 5. api.js same-origin /api/v1/... routing, Bearer ID token attachment, single 401 refresh retry, 403 handling
 * 6. Next.js proxy route.js forwards Authorization & headers without forwarding cookies or logging ID tokens
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');

function scanSrcRecursive(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...scanSrcRecursive(full));
    else out.push(full);
  }
  return out;
}

function runStructuralChecks() {
  console.log('🧪 Starting Frontend Firebase Auth Verification Suite [MOCKED]...\n');

  const srcFiles = scanSrcRecursive(path.join(frontendRoot, 'src'));
  for (const f of srcFiles) {
    const content = fs.readFileSync(f, 'utf8');
    for (const forbidden of [
      'dossier_session',
      'dossier_refresh',
      'dossier_access_token',
      'setAuthTokens',
      '/auth/login',
      '/auth/refresh',
      '/auth/logout',
      '/auth/forgot-password',
      'firebase-admin',
      'JWT_SECRET',
      'JWT_REFRESH_SECRET',
      "credentials: 'include'"
    ]) {
      assert(!content.includes(forbidden), `Obsolete/forbidden reference "${forbidden}" found in ${f}`);
    }
    assert(!/\b(localStorage|sessionStorage)\s*[.\[]/.test(content), `Forbidden Web Storage token access in ${f}`);
  }
  console.log('  ✅ [1/10] Zero custom JWT, cookie, Web Storage token, or Firebase Admin references in frontend/src.');

  const pkgSrc = fs.readFileSync(path.join(frontendRoot, 'package.json'), 'utf8');
  const appHostingSrc = fs.readFileSync(path.join(frontendRoot, 'apphosting.yaml'), 'utf8');
  assert(pkgSrc.includes('"firebase"'), 'frontend/package.json must include firebase client SDK');
  assert(appHostingSrc.includes('BACKEND_API_URL'), 'apphosting.yaml must configure server-only BACKEND_API_URL');
  assert(appHostingSrc.includes('NEXT_PUBLIC_FIREBASE_API_KEY') && appHostingSrc.includes('NEXT_PUBLIC_FIREBASE_APP_ID'), 'apphosting.yaml must include Firebase Web App config');
  assert(!appHostingSrc.includes('FIREBASE_SERVICE_ACCOUNT') && !appHostingSrc.includes('JWT_SECRET'), 'apphosting.yaml must never include Admin keys or JWT secrets');
  console.log('  ✅ [2/10] frontend/package.json & apphosting.yaml Firebase configuration verified.');

  const fbSrc = fs.readFileSync(path.join(frontendRoot, 'src/lib/firebase.js'), 'utf8');
  const apiSrc = fs.readFileSync(path.join(frontendRoot, 'src/lib/api.js'), 'utf8');
  const authCtxSrc = fs.readFileSync(path.join(frontendRoot, 'src/context/AuthContext.js'), 'utf8');
  const pageSrc = fs.readFileSync(path.join(frontendRoot, 'src/app/page.js'), 'utf8');
  const forgotSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ForgotPasswordModal.js'), 'utf8');
  const changeCredsSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ChangeCredentialsModal.js'), 'utf8');
  const protectedRouteSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/auth/ProtectedRoute.js'), 'utf8');

  assert(fbSrc.includes('initializeApp') && fbSrc.includes('getApps') && fbSrc.includes('getApp') && fbSrc.includes('browserLocalPersistence'), 'firebase.js must use singleton init and browserLocalPersistence');
  assert(authCtxSrc.includes('onAuthStateChanged') && authCtxSrc.includes('signInWithEmailAndPassword') && authCtxSrc.includes('createUserWithEmailAndPassword') && authCtxSrc.includes('signOut') && authCtxSrc.includes('sendPasswordResetEmail'), 'AuthContext must implement full Firebase Auth lifecycle');
  assert(authCtxSrc.includes('isAuthenticated'), 'AuthContext must expose isAuthenticated');
  assert(authCtxSrc.includes("'/auth/me'") && authCtxSrc.includes("'/auth/register'"), 'AuthContext must verify /auth/me and sync /auth/register');
  assert(pageSrc.includes('login(cleanEmail, password)') && pageSrc.includes('type="email"'), 'Login page must submit email/password via AuthContext');
  assert(forgotSrc.includes('sendPasswordReset('), 'ForgotPasswordModal must call Firebase sendPasswordReset');
  assert(changeCredsSrc.includes('updateUserPassword('), 'ChangeCredentialsModal must call updateUserPassword');
  assert(protectedRouteSrc.includes('!userProfile') && protectedRouteSrc.includes('allowedRoles') && protectedRouteSrc.includes('if (loading)'), 'ProtectedRoute must wait on loading and enforce session/RBAC');
  assert(apiSrc.includes('Authorization') && apiSrc.includes('Bearer '), 'api.js must attach Authorization: Bearer <Firebase ID token>');
  console.log('  ✅ [3/10] Firebase Client SDK, AuthContext, Login, Reset, Change Password & ProtectedRoute verified.');
}

async function runRuntimeChecks() {
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY = '';
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = '';
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = '';
  process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '';

  const firebaseMod = await import('../src/lib/firebase.js');
  assert.strictEqual(firebaseMod.isFirebaseClientConfigured(), false, 'Missing NEXT_PUBLIC_FIREBASE_* must report unconfigured');
  assert(firebaseMod.getMissingFirebaseConfigKeys().includes('NEXT_PUBLIC_FIREBASE_API_KEY'), 'Missing keys must be listed clearly');
  assert.throws(() => firebaseMod.getFirebaseAuthInstance(), /not configured/i);
  console.log('  ✅ [4/10] Missing Firebase client config validation verified.');

  process.env.BACKEND_API_URL = 'https://kumar-backend-820425633351.europe-west1.run.app/';
  const {
    resolveApiUrl,
    getImageUrl,
    apiFetch,
    fetchAuthorizedImageSrc,
    setTokenProviderForTests,
    resetSignedUrlCache
  } = await import('../src/lib/api.js');

  const origWindow = globalThis.window;
  const origFetch = globalThis.fetch;

  try {
    globalThis.window = { location: { protocol: 'https:', pathname: '/dashboard', href: '' } };
    assert.strictEqual(resolveApiUrl('/auth/me'), '/api/v1/auth/me');
    assert.strictEqual(resolveApiUrl('/contacts'), '/api/v1/contacts');
    assert.strictEqual(
      getImageUrl('gs://dossier-293fc.firebasestorage.app/users/10012/photo.png'),
      '/api/v1/upload/files/users%2F10012%2Fphoto.png'
    );

    globalThis.window = undefined;
    assert.strictEqual(
      resolveApiUrl('/auth/me'),
      'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/me'
    );
    globalThis.window = { location: { protocol: 'https:', pathname: '/dashboard', href: '' } };
    console.log('  ✅ [5/10] Same-origin browser proxy path & server-only BACKEND_API_URL SSR resolution verified.');

    // 6. Protected request attaches Firebase ID token Bearer header
    let tokenCalls = [];
    setTokenProviderForTests(async (forceRefresh) => {
      tokenCalls.push(Boolean(forceRefresh));
      return forceRefresh ? 'fb_id_token_refreshed' : 'fb_id_token_initial';
    });

    globalThis.fetch = async (url, opts) => {
      assert.strictEqual(url, '/api/v1/contacts');
      assert.strictEqual(opts.headers.Authorization, 'Bearer fb_id_token_initial');
      assert.strictEqual(opts.credentials, undefined, 'Must not use custom cookie credentials: include');
      return new Response(JSON.stringify([{ id: 1 }]), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    };
    const contacts = await apiFetch('/contacts');
    assert.strictEqual(contacts.length, 1);
    assert.deepStrictEqual(tokenCalls, [false]);
    console.log('  ✅ [6/10] Bearer ID token injection verified on /api/v1/contacts.');

    // 7. 401 triggers single forced token refresh + single retry (no infinite loop)
    tokenCalls = [];
    let attemptCount = 0;
    globalThis.fetch = async (url, opts) => {
      attemptCount++;
      if (attemptCount === 1) {
        assert.strictEqual(opts.headers.Authorization, 'Bearer fb_id_token_initial');
        return new Response(JSON.stringify({ error: 'Token expired' }), {
          status: 401,
          headers: { 'content-type': 'application/json' }
        });
      }
      assert.strictEqual(opts.headers.Authorization, 'Bearer fb_id_token_refreshed');
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    };
    const refreshedRes = await apiFetch('/commitments');
    assert.strictEqual(refreshedRes.ok, true);
    assert.strictEqual(attemptCount, 2);
    assert.deepStrictEqual(tokenCalls, [false, true]);

    // Persistent 401 stops after 1 retry (no infinite loop)
    let loopCount = 0;
    globalThis.fetch = async () => {
      loopCount++;
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'content-type': 'application/json' }
      });
    };
    await assert.rejects(() => apiFetch('/sources', { skipAuthRedirect: true }), (err) => err.status === 401);
    assert.strictEqual(loopCount, 2, '401 must retry at most once');
    // Concurrent 401 requests coalesce into ONE forced token refresh call
    tokenCalls = [];
    let cAttempts = 0;
    let cmAttempts = 0;
    let forcedRefreshCount = 0;
    setTokenProviderForTests(async (forceRefresh) => {
      if (forceRefresh) {
        forcedRefreshCount++;
        await new Promise((r) => setTimeout(r, 15));
        return 'fb_id_token_coalesced';
      }
      return 'fb_id_token_initial';
    });
    globalThis.fetch = async (url, opts) => {
      if (url.endsWith('/api/v1/contacts')) {
        cAttempts++;
        if (cAttempts === 1) return new Response(JSON.stringify({ error: 'Expired' }), { status: 401, headers: { 'content-type': 'application/json' } });
        assert.strictEqual(opts.headers.Authorization, 'Bearer fb_id_token_coalesced');
        return new Response(JSON.stringify([{ id: 10 }]), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.endsWith('/api/v1/commitments')) {
        cmAttempts++;
        if (cmAttempts === 1) return new Response(JSON.stringify({ error: 'Expired' }), { status: 401, headers: { 'content-type': 'application/json' } });
        assert.strictEqual(opts.headers.Authorization, 'Bearer fb_id_token_coalesced');
        return new Response(JSON.stringify([{ id: 20 }]), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      throw new Error(`Unexpected url: ${url}`);
    };
    const [coContacts, coCommits] = await Promise.all([apiFetch('/contacts'), apiFetch('/commitments')]);
    assert.strictEqual(forcedRefreshCount, 1, 'Concurrent 401 calls must coalesce forced getIdToken(true)');
    assert.strictEqual(coContacts[0].id, 10);
    assert.strictEqual(coCommits[0].id, 20);
    setTokenProviderForTests(async (forceRefresh) => {
      tokenCalls.push(Boolean(forceRefresh));
      return forceRefresh ? 'fb_id_token_refreshed' : 'fb_id_token_initial';
    });
    console.log('  ✅ [7/10] Single & coalesced forced Firebase ID token refresh on 401 without retry loop verified.');

    // 8. HTTP 403 handled without retry loop & network failure mapped cleanly
    let count403 = 0;
    globalThis.fetch = async () => {
      count403++;
      return new Response(JSON.stringify({ error: 'Forbidden: Account is disabled' }), {
        status: 403,
        headers: { 'content-type': 'application/json' }
      });
    };
    await assert.rejects(
      () => apiFetch('/auth/me', { skipAuthRedirect: true }),
      (err) => err.status === 403 && err.message === 'Forbidden: Account is disabled'
    );
    assert.strictEqual(count403, 1);

    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await assert.rejects(
      () => apiFetch('/auth/me', { skipAuthRedirect: true }),
      (err) => err.status === 0 && err.message.includes('Unable to reach Dossier backend service')
    );
    console.log('  ✅ [8/10] HTTP 403 and network failure error handling verified.');

    // 9. Authorized upload/image URL uses Bearer header via same-origin proxy
    resetSignedUrlCache();
    globalThis.fetch = async (url, opts) => {
      assert(url.startsWith('/api/v1/upload/files/users%2F10012%2Fphoto.png'));
      assert.strictEqual(opts.headers.Authorization, 'Bearer fb_id_token_initial');
      return new Response(JSON.stringify({ url: 'https://storage.googleapis.com/signed-url-mock' }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    };
    const signedImg = await fetchAuthorizedImageSrc('users/10012/photo.png');
    assert.strictEqual(signedImg, 'https://storage.googleapis.com/signed-url-mock');
    console.log('  ✅ [9/10] Protected Firebase Storage image lookup attaches Bearer ID token.');

    // 10. Next.js proxy route forwards Authorization, strips cookies, never logs tokens
    const { GET: proxyGET } = await import('../src/app/api/v1/[...path]/route.js');
    const logs = [];
    const origInfo = console.info;
    console.info = (...args) => logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    try {
      globalThis.fetch = async (targetUrl, opts) => {
        assert.strictEqual(targetUrl, 'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/me?foo=1');
        assert.strictEqual(opts.headers.get('authorization'), 'Bearer super_secret_firebase_jwt_token');
        assert.strictEqual(opts.headers.get('cookie'), null, 'Proxy must NOT forward cookies');
        const resHeaders = new Headers({ 'content-type': 'application/json' });
        resHeaders.append('set-cookie', 'legacy=1; Path=/');
        return new Response(JSON.stringify({ user: { id: 10012, role: 'owner' } }), {
          status: 200,
          headers: resHeaders
        });
      };

      const req = new Request('https://kumar-frontend--dossier-293fc.us-east4.hosted.app/api/v1/auth/me?foo=1', {
        method: 'GET',
        headers: {
          authorization: 'Bearer super_secret_firebase_jwt_token',
          cookie: 'dossier_session=legacy_should_be_dropped'
        }
      });
      const proxyRes = await proxyGET(req);
      assert.strictEqual(proxyRes.status, 200);
      assert.strictEqual(proxyRes.headers.get('set-cookie'), null, 'Proxy must not emit custom auth cookies');
      assert.strictEqual(proxyRes.headers.get('cdn-cache-control'), 'no-store');
      const logJoined = logs.join('\n');
      assert(!logJoined.includes('super_secret_firebase_jwt_token'), 'Proxy logs must NEVER expose Firebase ID token');
      console.log('  ✅ [10/10] Next.js proxy Authorization forwarding, cookie suppression, and token-free logs verified.');
    } finally {
      console.info = origInfo;
    }

    console.log('\n🎉 ALL 10 FRONTEND FIREBASE AUTH CHECKS PASSED [MOCKED]!');
  } finally {
    setTokenProviderForTests(null);
    globalThis.window = origWindow;
    globalThis.fetch = origFetch;
  }
}

runStructuralChecks();
runRuntimeChecks().catch((err) => {
  console.error('❌ Frontend Firebase Auth test failure:', err);
  process.exit(1);
});
