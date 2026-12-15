/**
 * Frontend Traditional JWT & HttpOnly Cookie Auth Client Verification Suite
 *
 * Verifies:
 * 1. Zero Firebase Auth SDK imports, zero accessToken-in-JSON checks, zero localStorage token storage
 * 2. Browser same-origin proxy routing (/api/v1/...) & SSR direct backend resolution
 * 3. HttpOnly cookie transmission (`credentials: 'include'`) and first-party cookie proxy rewrite
 * 4. In-memory CSRF token attachment + X-Requested-With header on mutations
 * 5. Coalesced single `401 -> POST /api/v1/auth/refresh` retry without concurrent race loops
 * 6. Separate HTTP 403 disabled/forbidden handling & network failure handling
 * 7. AuthContext (/login, /me, /register, /logout), ProtectedRoute RBAC, OTP reset modal, and change password modal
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
  console.log('🧪 Starting Frontend Traditional JWT & Cookie Auth Verification Suite...\n');

  const srcFiles = scanSrcRecursive(path.join(frontendRoot, 'src'));
  for (const f of srcFiles) {
    const content = fs.readFileSync(f, 'utf8');
    for (const forbidden of [
      'firebase/auth',
      'signInWithEmailAndPassword',
      'createUserWithEmailAndPassword',
      'onAuthStateChanged',
      'getIdToken',
      '@/lib/firebase',
      'Login succeeded without returning an access token.',
      'dossier_access_token',
      'setAuthTokens'
    ]) {
      assert(!content.includes(forbidden), `Forbidden reference "${forbidden}" found in ${f}`);
    }
  }
  assert(!fs.existsSync(path.join(frontendRoot, 'src/lib/firebase.js')), 'src/lib/firebase.js must be removed');
  console.log('  ✅ [1/10] Zero Firebase Auth references and zero accessToken/localStorage checks verified.');

  const apiSrc = fs.readFileSync(path.join(frontendRoot, 'src/lib/api.js'), 'utf8');
  const authCtxSrc = fs.readFileSync(path.join(frontendRoot, 'src/context/AuthContext.js'), 'utf8');
  const protectedRouteSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/auth/ProtectedRoute.js'), 'utf8');
  const pageSrc = fs.readFileSync(path.join(frontendRoot, 'src/app/page.js'), 'utf8');
  const forgotSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ForgotPasswordModal.js'), 'utf8');
  const changeCredsSrc = fs.readFileSync(path.join(frontendRoot, 'src/components/ChangeCredentialsModal.js'), 'utf8');
  const pkgSrc = fs.readFileSync(path.join(frontendRoot, 'package.json'), 'utf8');
  const appHostingSrc = fs.readFileSync(path.join(frontendRoot, 'apphosting.yaml'), 'utf8');

  assert(!pkgSrc.includes('"firebase"'), 'firebase package must be removed from frontend/package.json');
  assert(!appHostingSrc.includes('NEXT_PUBLIC_FIREBASE_'), 'NEXT_PUBLIC_FIREBASE_* must be removed from apphosting.yaml');
  assert(!appHostingSrc.includes('JWT_SECRET'), 'JWT secrets must never appear in frontend apphosting.yaml');
  console.log('  ✅ [2/10] frontend/package.json & apphosting.yaml cleanup verified.');

  assert(apiSrc.includes("credentials: 'include'"), 'api.js must send credentials: include');
  assert(!/\b(localStorage|sessionStorage)\s*[.\[]/.test(apiSrc), 'Tokens must not touch localStorage/sessionStorage');
  assert(apiSrc.includes('inFlightRefreshPromise'), 'api.js must coalesce concurrent 401 refresh calls');
  console.log('  ✅ [3/10] HttpOnly cookie credentials, zero browser storage, and coalesced refresh verified.');

  assert(authCtxSrc.includes("'/auth/login'") && authCtxSrc.includes('setCsrfToken'), 'AuthContext login must store csrfToken in memory');
  assert(authCtxSrc.includes("'/auth/me'"), 'AuthContext must hydrate session from GET /api/v1/auth/me');
  assert(authCtxSrc.includes("'/auth/logout'"), 'AuthContext must call POST /auth/logout');
  assert(authCtxSrc.includes("'/auth/register'"), 'AuthContext must call POST /auth/register');
  console.log('  ✅ [4/10] AuthContext endpoints (/login, /me, /register, /logout) verified.');

  const proxyPath = path.join(frontendRoot, 'src/app/api/v1/[...path]/route.js');
  assert(fs.existsSync(proxyPath), 'Same-origin /api/v1 proxy route.js must exist');
  const proxySrc = fs.readFileSync(proxyPath, 'utf8');
  assert(proxySrc.includes('SameSite=Lax') && proxySrc.includes('x-csrf-token'), 'Proxy must rewrite cookies first-party and forward CSRF headers');
  assert(protectedRouteSrc.includes('!userProfile') && protectedRouteSrc.includes('allowedRoles'), 'ProtectedRoute must enforce session + RBAC');
  assert(pageSrc.includes('login(cleanIdentifier, password)'), 'Login page must invoke AuthContext login()');
  assert(forgotSrc.includes("'/auth/forgot-password'") && forgotSrc.includes("'/auth/verify-otp'") && forgotSrc.includes("'/auth/reset-password'"), 'ForgotPasswordModal must use backend OTP endpoints');
  assert(changeCredsSrc.includes('updateUserPassword('), 'ChangeCredentialsModal must call updateUserPassword()');
  console.log('  ✅ [5/10] Same-origin proxy, ProtectedRoute RBAC, login page, OTP reset, and change password verified.');
}

async function runRuntimeChecks() {
  process.env.NEXT_PUBLIC_API_URL = 'https://kumar-backend-820425633351.europe-west1.run.app/';
  const {
    resolveApiUrl,
    getImageUrl,
    apiFetch,
    setCsrfToken,
    getCsrfToken,
    clearCsrfToken
  } = await import('../src/lib/api.js');

  const origWindow = globalThis.window;
  const origFetch = globalThis.fetch;

  try {
    globalThis.window = { location: { protocol: 'https:', pathname: '/dashboard', href: '' } };

    // 6. Browser same-origin URL & SSR backend URL normalization
    assert.strictEqual(resolveApiUrl('/auth/login'), '/api/v1/auth/login');
    assert.strictEqual(
      getImageUrl('gs://dossier-293fc.firebasestorage.app/users/10012/avatar.png'),
      '/api/v1/upload/files/users%2F10012%2Favatar.png'
    );

    globalThis.window = undefined;
    assert.strictEqual(
      resolveApiUrl('/auth/login'),
      'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/login'
    );
    globalThis.window = { location: { protocol: 'https:', pathname: '/dashboard', href: '' } };
    console.log('  ✅ [6/10] Browser same-origin proxy URL & SSR backend URL resolution verified.');

    // 7. Cookie credentials + in-memory CSRF token attachment on mutations
    clearCsrfToken();
    setCsrfToken('csrf_test_tok_123');
    globalThis.fetch = async (url, opts) => {
      assert.strictEqual(opts.credentials, 'include');
      assert.strictEqual(opts.headers['X-CSRF-Token'], 'csrf_test_tok_123');
      assert.strictEqual(opts.headers['X-Requested-With'], 'XMLHttpRequest');
      return new Response(JSON.stringify({ ok: true, csrfToken: 'csrf_rotated_456' }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    };
    const postRes = await apiFetch('/contacts', { method: 'POST', body: JSON.stringify({ first_name: 'Ana' }) });
    assert.strictEqual(postRes.ok, true);
    assert.strictEqual(getCsrfToken(), 'csrf_rotated_456');
    console.log('  ✅ [7/10] Cookie credentials, CSRF header attachment, and CSRF token rotation verified.');

    // 8. Concurrent 401 calls coalesce into a SINGLE POST /api/v1/auth/refresh + retry cleanly
    let refreshCallCount = 0;
    let contactsAttempts = 0;
    let commitmentsAttempts = 0;
    globalThis.fetch = async (url, opts) => {
      assert.strictEqual(opts.credentials, 'include');
      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCallCount++;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(JSON.stringify({ user: { id: 10012, role: 'owner' }, csrfToken: 'csrf_after_refresh' }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        });
      }
      if (url.endsWith('/api/v1/contacts')) {
        contactsAttempts++;
        if (contactsAttempts === 1) {
          return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify([{ id: 1 }]), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.endsWith('/api/v1/commitments')) {
        commitmentsAttempts++;
        if (commitmentsAttempts === 1) {
          return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify([{ id: 2 }]), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      throw new Error(`Unexpected URL: ${url}`);
    };

    const [cList, cmList] = await Promise.all([apiFetch('/contacts'), apiFetch('/commitments')]);
    assert.strictEqual(refreshCallCount, 1, 'Concurrent 401s must share ONE refresh request');
    assert.strictEqual(cList[0].id, 1);
    assert.strictEqual(cmList[0].id, 2);
    assert.strictEqual(getCsrfToken(), 'csrf_after_refresh');
    console.log('  ✅ [8/10] Coalesced single 401 -> /auth/refresh rotation & retry verified.');

    // 9. HTTP 403 does NOT trigger refresh loop & propagates backend message
    let calls403 = 0;
    globalThis.fetch = async () => {
      calls403++;
      return new Response(JSON.stringify({ error: 'Forbidden: Account is disabled' }), {
        status: 403,
        headers: { 'content-type': 'application/json' }
      });
    };
    await assert.rejects(
      () => apiFetch('/auth/me', { skipAuthRedirect: true }),
      (err) => err.status === 403 && err.message === 'Forbidden: Account is disabled'
    );
    assert.strictEqual(calls403, 1);
    console.log('  ✅ [9/10] Separate HTTP 403 disabled handling without refresh loop verified.');

    // 10. Network failure mapping
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await assert.rejects(
      () => apiFetch('/auth/me', { skipAuthRedirect: true }),
      (err) => err.status === 0 && err.message.includes('Unable to reach Dossier backend service')
    );
    console.log('  ✅ [10/12] Network failure error mapping verified.');

    // 11. Next.js Proxy POST /api/v1/auth/login Set-Cookie preservation + sanitized diagnostics
    const { GET: proxyGET, POST: proxyPOST } = await import('../src/app/api/v1/[...path]/route.js');
    process.env.BACKEND_API_URL = 'https://kumar-backend-820425633351.europe-west1.run.app';
    const capturedLogs = [];
    const origConsoleInfo = console.info;
    console.info = (...args) => {
      capturedLogs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    };

    try {
      globalThis.fetch = async (targetUrl, opts) => {
        assert.strictEqual(targetUrl, 'https://kumar-backend-820425633351.europe-west1.run.app/api/v1/auth/login');
        assert.strictEqual(opts.method, 'POST');
        assert(opts.headers.get('x-correlation-id'), 'Proxy must attach x-correlation-id');
        const upstreamHeaders = new Headers({ 'content-type': 'application/json' });
        upstreamHeaders.append(
          'set-cookie',
          'dossier_session=secret_jwt_access_val; Domain=kumar-backend.run.app; Path=/; HttpOnly; Secure; SameSite=None'
        );
        upstreamHeaders.append(
          'set-cookie',
          'dossier_refresh=secret_jwt_refresh_val; Domain=kumar-backend.run.app; Path=/api/v1/auth; HttpOnly; Secure; SameSite=None'
        );
        return new Response(JSON.stringify({ user: { id: 1, role: 'owner' }, csrfToken: 'csrf_123' }), {
          status: 200,
          headers: upstreamHeaders
        });
      };

      const loginReq = new Request('http://0.0.0.0:8080/api/v1/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-proto': 'https',
          origin: 'https://kumar-frontend--dossier-293fc.us-east4.hosted.app'
        },
        body: JSON.stringify({ username: 'owner', password: 'secret' })
      });
      const loginRes = await proxyPOST(loginReq);
      assert.strictEqual(loginRes.status, 200);
      assert.strictEqual(loginRes.headers.get('cdn-cache-control'), 'no-store');
      const outCookies = loginRes.headers.getSetCookie();
      assert.strictEqual(outCookies.length, 2, 'Both Set-Cookie headers must be preserved individually');
      assert(outCookies[0].includes('dossier_session=secret_jwt_access_val'));
      assert(outCookies[0].includes('Path=/') && outCookies[0].includes('SameSite=Lax') && outCookies[0].includes('Secure') && !/domain=/i.test(outCookies[0]));
      assert(outCookies[1].includes('dossier_refresh=secret_jwt_refresh_val'));
      assert(outCookies[1].includes('Path=/api/v1/auth') && outCookies[1].includes('SameSite=Lax') && outCookies[1].includes('Secure') && !/domain=/i.test(outCookies[1]));

      const allLogText11 = capturedLogs.join('\n');
      assert(allLogText11.includes('[API Proxy Auth Diag]'), 'Must log safe auth diagnostics');
      assert(!allLogText11.includes('secret_jwt_access_val') && !allLogText11.includes('secret_jwt_refresh_val'), 'Logs must never expose cookie values');
      console.log('  ✅ [11/12] Proxy login multi-Set-Cookie preservation, attribute normalization, and safe diagnostics verified.');

      // 12. Next.js Proxy GET /api/v1/contacts & /commitments verbatim Cookie forwarding + diagnostics
      for (const protectedPath of ['/api/v1/contacts', '/api/v1/commitments']) {
        globalThis.fetch = async (targetUrl, opts) => {
          assert.strictEqual(targetUrl, `https://kumar-backend-820425633351.europe-west1.run.app${protectedPath}`);
          assert.strictEqual(opts.headers.get('cookie'), 'dossier_session=secret_jwt_access_val; other_pref=1');
          assert(opts.headers.get('x-correlation-id'), 'Proxy must forward x-correlation-id');
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'content-type': 'application/json' }
          });
        };

        const protReq = new Request(`https://kumar-frontend--dossier-293fc.us-east4.hosted.app${protectedPath}`, {
          method: 'GET',
          headers: {
            cookie: 'dossier_session=secret_jwt_access_val; other_pref=1'
          }
        });
        const protRes = await proxyGET(protReq);
        assert.strictEqual(protRes.status, 200);
      }

      const allLogText12 = capturedLogs.join('\n');
      assert(allLogText12.includes('[API Proxy Protected Diag]'), 'Must log safe protected request diagnostics');
      assert(allLogText12.includes('dossier_session') && allLogText12.includes('"forwardedCookiePresent":true'));
      assert(!allLogText12.includes('secret_jwt_access_val'), 'Protected diagnostics must never expose JWT cookie values');
      console.log('  ✅ [12/12] Proxy protected Cookie forwarding & correlation diagnostics verified.');
    } finally {
      console.info = origConsoleInfo;
    }

    console.log('\n🎉 ALL 12 FRONTEND JWT, PROXY & HTTPONLY COOKIE CHECKS PASSED!');
  } finally {
    globalThis.window = origWindow;
    globalThis.fetch = origFetch;
    clearCsrfToken();
  }
}

runStructuralChecks();
runRuntimeChecks().catch((err) => {
  console.error('❌ Frontend JWT test failure:', err);
  process.exit(1);
});
