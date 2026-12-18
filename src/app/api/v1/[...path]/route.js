import crypto from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_PROD_BACKEND = 'https://kumar-backend-820425633351.europe-west1.run.app';

function getBackendBaseUrl() {
  const raw =
    process.env.BACKEND_API_URL ||
    (process.env.NODE_ENV === 'production' ? DEFAULT_PROD_BACKEND : 'http://127.0.0.1:5000');
  return String(raw)
    .trim()
    .replace('://0.0.0.0', '://127.0.0.1')
    .replace(/\/+$/, '')
    .replace(/\/api\/v1$/, '');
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
  const correlationId = (request.headers.get('x-correlation-id') || '').trim() || crypto.randomUUID();

  const forwardHeaders = new Headers();
  const allowedRequestHeaders = [
    'accept',
    'accept-language',
    'authorization',
    'cache-control',
    'content-type',
    'origin',
    'pragma',
    'referer',
    'x-forwarded-host',
    'x-forwarded-proto',
    'x-requested-with'
  ];

  // Forward only required headers (explicitly excludes cookies & never logs ID tokens)
  for (const name of allowedRequestHeaders) {
    const val = request.headers.get(name);
    if (val) forwardHeaders.set(name, val);
  }
  forwardHeaders.set('x-correlation-id', correlationId);

  const hasAuthorization = Boolean(forwardHeaders.get('authorization'));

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
    console.error('[API Proxy] Upstream request failed:', {
      correlationId,
      method: request.method,
      path: incomingUrl.pathname,
      error: err?.message || String(err)
    });
    return Response.json(
      { error: 'Unable to reach Dossier backend service.' },
      { status: 502 }
    );
  }

  const resHeaders = new Headers();
  const skipResponseHeaders = new Set([
    'cache-control',
    'cdn-cache-control',
    'connection',
    'content-encoding',
    'content-length',
    'keep-alive',
    'pragma',
    'set-cookie',
    'surrogate-control',
    'transfer-encoding'
  ]);

  upstreamRes.headers.forEach((value, key) => {
    if (!skipResponseHeaders.has(key.toLowerCase())) {
      resHeaders.set(key, value);
    }
  });

  resHeaders.set('cache-control', 'no-store, no-cache, must-revalidate, private');
  resHeaders.set('cdn-cache-control', 'no-store');
  resHeaders.set('surrogate-control', 'no-store');
  resHeaders.set('pragma', 'no-cache');
  resHeaders.set('x-correlation-id', upstreamRes.headers.get('x-correlation-id') || correlationId);

  if (incomingUrl.pathname.startsWith('/api/v1/auth/')) {
    console.info('[API Proxy Firebase Auth]', {
      correlationId,
      method: request.method,
      path: incomingUrl.pathname,
      hasAuthorization,
      backendStatus: upstreamRes.status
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
