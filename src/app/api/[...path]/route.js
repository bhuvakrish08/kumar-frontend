export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getBackendBaseUrl() {
  const raw =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');
  return raw.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

function getSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function rewriteCookieForClientOrigin(rawCookie, isHttpsClient) {
  // Drop upstream Domain and normalize SameSite=None -> SameSite=Lax so session cookies
  // act strictly first-party on the Next.js host across all browsers.
  let adjusted = String(rawCookie || '')
    .replace(/;\s*domain=[^;]+/gi, '')
    .replace(/;\s*samesite=none\b/gi, '; SameSite=Lax');
  if (!isHttpsClient) {
    // Plain HTTP local dev (http://localhost:3000 / http://127.0.0.1:3000) cannot keep Secure cookies
    adjusted = adjusted.replace(/;\s*secure\b/gi, '');
  }
  return adjusted;
}

async function proxyRequest(request) {
  const backendBase = getBackendBaseUrl();
  if (!backendBase || backendBase.includes('REPLACE_WITH_CLOUD_RUN_BACKEND_URL')) {
    return Response.json(
      { error: 'Frontend API proxy misconfigured: BACKEND_API_URL / NEXT_PUBLIC_API_URL is missing.' },
      { status: 500 }
    );
  }
  const targetUrl = `${backendBase}${request.nextUrl.pathname}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  const allowedRequestHeaders = [
    'accept',
    'accept-language',
    'authorization',
    'cache-control',
    'content-type',
    'cookie',
    'pragma',
    'x-correlation-id',
    'x-requested-with'
  ];

  for (const name of allowedRequestHeaders) {
    const val = request.headers.get(name);
    if (val) forwardHeaders.set(name, val);
  }

  const fetchOptions = {
    method: request.method,
    headers: forwardHeaders,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(60000)
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const bodyBuf = await request.arrayBuffer();
    if (bodyBuf.byteLength > 0) {
      fetchOptions.body = bodyBuf;
    }
  }

  let upstreamRes;
  try {
    upstreamRes = await fetch(targetUrl, fetchOptions);
  } catch (err) {
    console.error('[API Proxy] Upstream fetch failed:', targetUrl, err?.message || err);
    return Response.json(
      { error: `Backend proxy error: ${err.message}` },
      { status: 502 }
    );
  }

  const resHeaders = new Headers();
  const skipResponseHeaders = new Set([
    'cache-control',
    'connection',
    'content-encoding',
    'content-length',
    'keep-alive',
    'pragma',
    'set-cookie',
    'transfer-encoding'
  ]);

  upstreamRes.headers.forEach((value, key) => {
    if (!skipResponseHeaders.has(key.toLowerCase())) {
      resHeaders.set(key, value);
    }
  });

  // Prevent CDN or browser caching of authenticated responses / 401 states
  resHeaders.set('cache-control', 'no-store, no-cache, must-revalidate, private');
  resHeaders.set('pragma', 'no-cache');

  const forwardedProto = (request.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttpsClient = request.nextUrl.protocol === 'https:' || forwardedProto === 'https';

  for (const rawCookie of getSetCookieHeaders(upstreamRes.headers)) {
    resHeaders.append('set-cookie', rewriteCookieForClientOrigin(rawCookie, isHttpsClient));
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    statusText: upstreamRes.statusText,
    headers: resHeaders
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
export const HEAD = proxyRequest;
