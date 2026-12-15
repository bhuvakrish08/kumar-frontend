function getBaseApiUrl() {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  return (envUrl || 'http://localhost:5000').replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

export function resolveApiUrl(endpoint) {
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    let absUrl = endpoint;
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      absUrl.startsWith('http://') &&
      !absUrl.includes('localhost') &&
      !absUrl.includes('127.0.0.1')
    ) {
      absUrl = absUrl.replace(/^http:\/\//, 'https://');
    }
    return absUrl;
  }

  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const apiPath = cleanEndpoint.startsWith('/api/v1/') ? cleanEndpoint : `/api/v1${cleanEndpoint}`;

  // In browser runtime, always route through the same-origin Next.js /api/v1 proxy so
  // HttpOnly auth cookies stay strict first-party cookies across Chrome, Safari, and Incognito.
  if (typeof window !== 'undefined') {
    return apiPath;
  }

  const base = getBaseApiUrl();
  return `${base}${apiPath}`;
}

export function getImageUrl(pathOrUrl) {
  if (!pathOrUrl) return '';

  let cleanPath = pathOrUrl;
  if (cleanPath.startsWith('gs://')) {
    const withoutScheme = cleanPath.replace(/^gs:\/\/[^/]+\//, '');
    cleanPath = `/api/v1/upload/files/${encodeURIComponent(withoutScheme)}`;
  } else if (cleanPath.startsWith('users/') && !cleanPath.startsWith('/')) {
    cleanPath = `/api/v1/upload/files/${encodeURIComponent(cleanPath)}`;
  }

  if (
    cleanPath.startsWith('http://localhost:5000') ||
    cleanPath.startsWith('https://localhost:5000') ||
    cleanPath.startsWith('http://127.0.0.1:5000') ||
    cleanPath.startsWith('https://127.0.0.1:5000')
  ) {
    cleanPath = cleanPath.replace(/^https?:\/\/(localhost|127\.0\.0\.1):5000/, '');
  }

  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && cleanPath.startsWith('http://')) {
      return cleanPath.replace(/^http:\/\//, 'https://');
    }
    return cleanPath;
  }

  const formattedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  if (typeof window !== 'undefined' && formattedPath.startsWith('/api/v1/')) {
    return formattedPath;
  }

  const base = getBaseApiUrl();
  let fullUrl = `${base}${formattedPath}`;
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    fullUrl.startsWith('http://') &&
    !fullUrl.includes('localhost') &&
    !fullUrl.includes('127.0.0.1')
  ) {
    fullUrl = fullUrl.replace(/^http:\/\//, 'https://');
  }
  return fullUrl;
}

// Strict in-memory CSRF token store (never stored in localStorage or sessionStorage)
let inMemoryCsrfToken = null;
const signedImageUrlCache = new Map();
const SIGNED_CACHE_TTL_MS = 10 * 60 * 1000;

export function setCsrfToken(token) {
  inMemoryCsrfToken = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function getCsrfToken() {
  return inMemoryCsrfToken;
}

export function clearCsrfToken() {
  inMemoryCsrfToken = null;
  signedImageUrlCache.clear();
}

export async function fetchAuthorizedImageSrc(pathOrUrl) {
  const resolved = getImageUrl(pathOrUrl);
  if (!resolved) return '';

  const needsAuth = resolved.includes('/api/v1/upload/files/');
  if (!needsAuth) {
    return resolved;
  }

  const cached = signedImageUrlCache.get(pathOrUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const separator = resolved.includes('?') ? '&' : '?';
  const signedEndpoint = `${resolved}${separator}signed=true`;

  const res = await fetch(signedEndpoint, {
    credentials: 'include',
    cache: 'no-store'
  });
  if (!res.ok) {
    return '';
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (data?.url) {
      signedImageUrlCache.set(pathOrUrl, { url: data.url, expiresAt: Date.now() + SIGNED_CACHE_TTL_MS });
      return data.url;
    }
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

let isRedirectingToLogin = false;
let inFlightRefreshPromise = null;

function handleUnauthorizedSession(skipRedirect = false) {
  clearCsrfToken();
  if (typeof window === 'undefined') {
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }

  if (
    !skipRedirect &&
    window.location.pathname !== '/' &&
    window.location.pathname !== '/login' &&
    !isRedirectingToLogin
  ) {
    isRedirectingToLogin = true;
    window.location.href = '/';
  }
  const err = new Error('Unauthorized');
  err.status = 401;
  throw err;
}

export async function refreshAuthSession() {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    try {
      const refreshUrl = resolveApiUrl('/auth/refresh');
      const res = await fetch(refreshUrl, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(inMemoryCsrfToken ? { 'X-CSRF-Token': inMemoryCsrfToken } : {})
        }
      });
      if (!res.ok) {
        clearCsrfToken();
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (data?.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      return data?.user || null;
    } catch {
      return null;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

async function parseErrorResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  let data = {};
  let rawText = '';
  try {
    rawText = await response.text();
    if (rawText && (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('['))) {
      data = JSON.parse(rawText);
    }
  } catch {
    data = {};
  }
  const snippet = rawText
    ? rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
    : '';
  const message =
    data?.error ||
    data?.message ||
    (snippet ? `HTTP ${response.status}: ${snippet}` : `Request failed with status ${response.status}`);
  const err = new Error(message);
  err.status = response.status;
  err.data = data;
  return { err, data };
}

function isNonRefreshableAuthEndpoint(url) {
  return (
    url.includes('/api/v1/auth/login') ||
    url.includes('/api/v1/auth/register') ||
    url.includes('/api/v1/auth/refresh') ||
    url.includes('/api/v1/auth/logout') ||
    url.includes('/api/v1/auth/forgot-password') ||
    url.includes('/api/v1/auth/verify-otp') ||
    url.includes('/api/v1/auth/reset-password')
  );
}

async function executeCookieFetch(url, options = {}, { retried = false } = {}) {
  const {
    skipAuthRedirect = false,
    skipRefresh = false,
    headers: customHeaders = {},
    isMultipart = false,
    ...fetchRest
  } = options;

  const method = String(fetchRest.method || 'GET').toUpperCase();
  const headers = { ...customHeaders };
  if (!isMultipart && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-Requested-With'] = headers['X-Requested-With'] || 'XMLHttpRequest';
    if (inMemoryCsrfToken && !headers['X-CSRF-Token']) {
      headers['X-CSRF-Token'] = inMemoryCsrfToken;
    }
  }

  let response;
  try {
    response = await fetch(url, {
      ...fetchRest,
      method,
      headers,
      credentials: 'include',
      cache: fetchRest.cache || 'no-store'
    });
  } catch (networkErr) {
    console.error('[AuthDiag] Network failure calling API:', { url, method });
    const err = new Error('Unable to reach Dossier backend service. Please verify connectivity.');
    err.cause = networkErr;
    err.status = 0;
    throw err;
  }

  if (url.includes('/api/v1/auth/')) {
    console.info('[AuthDiag] Auth API status:', { url, method, status: response.status, retried });
  }

  const canRefresh = !skipRefresh && !retried && !isNonRefreshableAuthEndpoint(url);
  if (response.status === 401 && canRefresh) {
    const refreshedUser = await refreshAuthSession();
    if (refreshedUser) {
      return executeCookieFetch(url, options, { retried: true });
    }
    handleUnauthorizedSession(skipAuthRedirect);
  }

  if (response.status === 401 && !isNonRefreshableAuthEndpoint(url)) {
    handleUnauthorizedSession(skipAuthRedirect);
  }

  return response;
}

export async function apiFetch(endpoint, options = {}) {
  const url = resolveApiUrl(endpoint);
  const response = await executeCookieFetch(url, options);

  if (!response.ok) {
    const { err } = await parseErrorResponse(response);
    throw err;
  }

  if (response.status === 204) return {};

  const text = await response.text();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    if (parsed?.csrfToken) {
      setCsrfToken(parsed.csrfToken);
    }
    return parsed;
  } catch {
    return {};
  }
}

export async function apiStreamFetch(endpoint, options = {}, onProgress = null) {
  const url = resolveApiUrl(endpoint);
  const response = await executeCookieFetch(url, {
    ...options,
    headers: {
      Accept: 'text/event-stream, application/json',
      ...(options.headers || {})
    }
  });

  if (!response.ok) {
    const { err } = await parseErrorResponse(response);
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !response.body) {
    return response.json().catch(() => ({}));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult = null;
  let streamError = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data:')) {
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const evt = JSON.parse(jsonStr);
          if (evt.stage === 'ERROR') {
            streamError = new Error(evt.message || 'Analysis failed');
          }
          if (onProgress && typeof onProgress === 'function') {
            onProgress(evt);
          }
          if (evt.data) {
            finalResult = evt.data;
          }
        } catch {
          // ignore chunk parse failure
        }
      }
    }
  }

  if (streamError) throw streamError;
  if (!finalResult) throw new Error('Incomplete response received from server');
  return finalResult;
}

export async function apiUploadFile(file) {
  const url = resolveApiUrl('/upload');
  const formData = new FormData();
  formData.append('file', file);

  const response = await executeCookieFetch(url, {
    method: 'POST',
    body: formData,
    isMultipart: true
  });

  if (!response.ok) {
    const { err } = await parseErrorResponse(response);
    throw err;
  }

  return response.json().catch(() => ({}));
}

export function resetUnauthorizedRedirectFlag() {
  isRedirectingToLogin = false;
}
