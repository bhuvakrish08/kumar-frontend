import crypto from 'node:crypto';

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

function splitCombinedSetCookieHeader(headerVal) {
  if (!headerVal) return [];
  return String(headerVal)
    .split(/,(?=\s*[A-Za-z0-9!#$%&'*+.^_`|~-]+=)/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function getSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  return splitCombinedSetCookieHeader(headers.get('set-cookie'));
}

function detectHttpsClient(request, incomingUrl) {
  if (incomingUrl.protocol === 'https:') return true;

  const forwardedProto = (request.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return true;

  const forwarded = request.headers.get('forwarded') || '';
  if (/\bproto=https\b/i.test(forwarded)) return true;

  const forwardedSsl = (request.headers.get('x-forwarded-ssl') || '').trim().toLowerCase();
  return forwardedSsl === 'on';
}

function rewriteCookieForClientOrigin(rawCookie, isHttpsClient) {
  // Bind cookies strictly as first-party cookies on the frontend origin (no Domain
  // attribute, SameSite=Lax, Secure on HTTPS) so browsers never block them cross-site.
  let adjusted = String(rawCookie || '')
    .replace(/;\s*domain=[^;]+/gi, '')
    .replace(/;\s*samesite=none\b/gi, '; SameSite=Lax');

  if (!/;\s*samesite=/i.test(adjusted)) {
    adjusted = `${adjusted}; SameSite=Lax`;
  }

  if (isHttpsClient && !/;\s*secure\b/i.test(adjusted)) {
    adjusted = `${adjusted}; Secure`;
  } else if (!isHttpsClient) {
    adjusted = adjusted.replace(/;\s*secure\b/gi, '');
  }
  return adjusted;
}

function extractCookieNames(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return [];
  return cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .map((pair) => {
      const eq = pair.indexOf('=');
      return eq > 0 ? pair.slice(0, eq).trim() : '';
    })
    .filter(Boolean);
}

function extractSanitizedSetCookieMeta(rawCookie) {
  const parts = String(rawCookie || '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return { name: '', attributes: [] };
  const eq = parts[0].indexOf('=');
  const name = eq > 0 ? parts[0].slice(0, eq).trim() : parts[0];
  return {
    name,
    attributes: parts.slice(1)
  };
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
    'x-csrf-token',
    'x-forwarded-host',
    'x-forwarded-proto',
    'x-requested-with'
  ];

  for (const name of allowedRequestHeaders) {
    const val = request.headers.get(name);
    if (val) forwardHeaders.set(name, val);
  }

  const incomingCookie = request.headers.get('cookie');
  const incomingCookiePresent = Boolean(incomingCookie && incomingCookie.trim());
  const incomingCookieNames = extractCookieNames(incomingCookie);
  if (incomingCookiePresent) {
    forwardHeaders.set('cookie', incomingCookie);
  }
  const forwardedCookiePresent = Boolean(forwardHeaders.get('cookie'));
  forwardHeaders.set('x-correlation-id', correlationId);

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

  const isHttpsClient = detectHttpsClient(request, incomingUrl);
  const rawSetCookies = getSetCookieHeaders(upstreamRes.headers);
  const rewrittenCookies = [];
  for (const rawCookie of rawSetCookies) {
    const rewritten = rewriteCookieForClientOrigin(rawCookie, isHttpsClient);
    rewrittenCookies.push(rewritten);
    resHeaders.append('set-cookie', rewritten);
  }

  if (incomingUrl.pathname === '/api/v1/auth/login' || rawSetCookies.length > 0) {
    console.info('[API Proxy Auth Diag]', {
      correlationId,
      method: request.method,
      path: incomingUrl.pathname,
      status: upstreamRes.status,
      setCookieCount: rewrittenCookies.length,
      cookies: rewrittenCookies.map(extractSanitizedSetCookieMeta),
      incomingCookiePresent,
      forwardedCookiePresent
    });
  } else {
    console.info('[API Proxy Protected Diag]', {
      correlationId,
      method: request.method,
      path: incomingUrl.pathname,
      incomingCookiePresent,
      incomingCookieNames,
      forwardedCookiePresent,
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
