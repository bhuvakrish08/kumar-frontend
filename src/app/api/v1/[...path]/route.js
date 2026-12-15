export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_PROD_BACKEND = 'https://kumar-backend-820425633351.europe-west1.run.app';

function getBackendBaseUrl() {
  const raw =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === 'production' ? DEFAULT_PROD_BACKEND : 'http://localhost:5000');
  return String(raw).trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

function getSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function rewriteCookieForClientOrigin(rawCookie, isHttpsClient) {
  // Bind cookies as strict first-party cookies on the Next.js host so browsers
  // never block them as third-party cross-site cookies.
  let adjusted = String(rawCookie || '')
    .replace(/;\s*domain=[^;]+/gi, '')
    .replace(/;\s*samesite=none\b/gi, '; SameSite=Lax');

  if (isHttpsClient && !/;\s*secure\b/i.test(adjusted)) {
    adjusted = `${adjusted}; Secure`;
  } else if (!isHttpsClient) {
    adjusted = adjusted.replace(/;\s*secure\b/gi, '');
  }
  return adjusted;
}

async function proxyRequest(request) {
  const backendBase = getBackendBaseUrl();
  if (!backendBase) {
    return Response.json(
      { error: 'Frontend API proxy misconfigured: BACKEND_API_URL is missing.' },
      { status: 500 }
    );
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = `${backendBase}${incomingUrl.pathname}${incomingUrl.search}`;

  const forwardHeaders = new Headers();
  const allowedRequestHeaders = [
    'accept',
    'accept-language',
    'authorization',
    'cache-control',
    'content-type',
    'cookie',
    'origin',
    'pragma',
    'referer',
    'x-correlation-id',
    'x-csrf-token',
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
    console.error('[API Proxy] Upstream request failed:', incomingUrl.pathname, err?.message || err);
    return Response.json(
      { error: 'Unable to reach Dossier backend service.' },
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

  resHeaders.set('cache-control', 'no-store, no-cache, must-revalidate, private');
  resHeaders.set('pragma', 'no-cache');

  const forwardedProto = (request.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttpsClient = incomingUrl.protocol === 'https:' || forwardedProto === 'https';

  const setCookies = getSetCookieHeaders(upstreamRes.headers);
  for (const rawCookie of setCookies) {
    resHeaders.append('set-cookie', rewriteCookieForClientOrigin(rawCookie, isHttpsClient));
  }

  if (incomingUrl.pathname.startsWith('/api/v1/auth/')) {
    console.info('[API Proxy Auth]', {
      method: request.method,
      path: incomingUrl.pathname,
      status: upstreamRes.status,
      incomingCookiePresent: Boolean(request.headers.get('cookie')),
      setCookieCount: setCookies.length
    });
  }

  const responseBody = [204, 304].includes(upstreamRes.status) ? null : upstreamRes.body;
  return new Response(responseBody, {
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
