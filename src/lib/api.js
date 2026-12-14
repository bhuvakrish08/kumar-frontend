import { signOut } from 'firebase/auth';
import { auth, isFirebaseClientConfigured } from './firebase.js';

function getBaseApiUrl() {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  return (envUrl || 'http://localhost:5000').replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

export function resolveApiUrl(endpoint) {
  let url;
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    url = endpoint;
  } else {
    const base = getBaseApiUrl();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    url = cleanEndpoint.startsWith('/api/v1/') ? `${base}${cleanEndpoint}` : `${base}/api/v1${cleanEndpoint}`;
  }

  // Prevent Mixed Content errors: upgrade HTTP to HTTPS on HTTPS pages (except localhost)
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    url.startsWith('http://') &&
    !url.includes('localhost') &&
    !url.includes('127.0.0.1')
  ) {
    url = url.replace(/^http:\/\//, 'https://');
  }

  return url;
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

  const base = getBaseApiUrl();
  const formattedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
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

const signedImageUrlCache = new Map(); // pathOrUrl -> { url, expiresAt }
const SIGNED_CACHE_TTL_MS = 10 * 60 * 1000;

export async function fetchAuthorizedImageSrc(pathOrUrl) {
  const resolved = getImageUrl(pathOrUrl);
  if (!resolved) return '';

  const needsBearer = resolved.includes('/api/v1/upload/files/');
  if (!needsBearer) {
    return resolved;
  }

  const cached = signedImageUrlCache.get(pathOrUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const separator = resolved.includes('?') ? '&' : '?';
  const signedEndpoint = `${resolved}${separator}signed=true`;

  const token = await getValidFirebaseToken(false);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(signedEndpoint, { headers, cache: 'no-store' });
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
  const objectUrl = URL.createObjectURL(blob);
  return objectUrl;
}

let isRedirectingToLogin = false;

async function handleUnauthorizedSession(skipRedirect = false) {
  if (typeof window === 'undefined') {
    throw new Error('Unauthorized');
  }

  if (auth && auth.currentUser) {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut error
    }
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
  throw new Error('Unauthorized');
}

export async function getValidFirebaseToken(forceRefresh = false) {
  if (!isFirebaseClientConfigured() || !auth) {
    return null;
  }
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  if (!auth.currentUser) {
    return null;
  }
  return auth.currentUser.getIdToken(forceRefresh);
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

async function executeAuthenticatedFetch(url, options = {}, { retried = false } = {}) {
  const {
    skipAuth = false,
    skipAuthRedirect = false,
    headers: customHeaders = {},
    isMultipart = false,
    ...fetchRest
  } = options;

  const headers = { ...customHeaders };
  if (!isMultipart && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!skipAuth) {
    const token = await getValidFirebaseToken(retried);
    if (!token) {
      await handleUnauthorizedSession(skipAuthRedirect);
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, {
      ...fetchRest,
      headers,
      cache: fetchRest.cache || 'no-store'
    });
  } catch (networkErr) {
    const err = new Error('Unable to reach Dossier backend service. Please verify connectivity.');
    err.cause = networkErr;
    err.status = 0;
    throw err;
  }

  if (response.status === 401 && !skipAuth) {
    if (!retried) {
      return executeAuthenticatedFetch(url, options, { retried: true });
    }
    await handleUnauthorizedSession(skipAuthRedirect);
  }

  return response;
}

export async function apiFetch(endpoint, options = {}) {
  const url = resolveApiUrl(endpoint);
  const response = await executeAuthenticatedFetch(url, options);

  if (!response.ok) {
    const { err } = await parseErrorResponse(response);
    throw err;
  }

  if (response.status === 204) return {};

  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export async function apiStreamFetch(endpoint, options = {}, onProgress = null) {
  const url = resolveApiUrl(endpoint);
  const response = await executeAuthenticatedFetch(url, {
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
    const data = await response.json().catch(() => ({}));
    return data;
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

  const response = await executeAuthenticatedFetch(url, {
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
