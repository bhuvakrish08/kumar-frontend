import { signOut } from 'firebase/auth';
import { auth, isFirebaseClientConfigured, ensureAuthPersistenceReady } from './firebase.js';

function getServerBackendBaseUrl() {
  const envUrl = process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL;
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

  // In browser execution, route strictly through the same-origin Next.js /api/v1 proxy
  // which attaches/forwards Authorization: Bearer <Firebase ID token> to Cloud Run.
  if (typeof window !== 'undefined') {
    return apiPath;
  }

  const base = getServerBackendBaseUrl();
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
  if (typeof window !== 'undefined') {
    return formattedPath;
  }

  const base = getServerBackendBaseUrl();
  return `${base}${formattedPath}`;
}

let customTokenProvider = null;
let inFlightTokenRefreshPromise = null;

export function setTokenProviderForTests(fn) {
  customTokenProvider = typeof fn === 'function' ? fn : null;
}

async function resolveCurrentFirebaseToken(forceRefresh = false) {
  if (customTokenProvider) {
    return customTokenProvider(forceRefresh);
  }
  if (!isFirebaseClientConfigured() || !auth) {
    return null;
  }
  await ensureAuthPersistenceReady();
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken(forceRefresh);
}

export async function getValidFirebaseToken(forceRefresh = false) {
  if (!forceRefresh) {
    return resolveCurrentFirebaseToken(false);
  }
  if (!inFlightTokenRefreshPromise) {
    inFlightTokenRefreshPromise = resolveCurrentFirebaseToken(true).finally(() => {
      inFlightTokenRefreshPromise = null;
    });
  }
  return inFlightTokenRefreshPromise;
}

const signedImageUrlCache = new Map();
const inFlightImageRequests = new Map();
const inFlightGetRequests = new Map();
const SIGNED_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_IMAGE_CACHE_SIZE = 150;

function revokeIfBlobUrl(url) {
  if (typeof url === 'string' && url.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
}

function setBoundedImageCache(key, url) {
  if (signedImageUrlCache.size >= MAX_IMAGE_CACHE_SIZE) {
    const oldestKey = signedImageUrlCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldest = signedImageUrlCache.get(oldestKey);
      revokeIfBlobUrl(oldest?.url);
      signedImageUrlCache.delete(oldestKey);
    }
  }
  signedImageUrlCache.set(key, { url, expiresAt: Date.now() + SIGNED_CACHE_TTL_MS });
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
  if (cached) {
    revokeIfBlobUrl(cached.url);
    signedImageUrlCache.delete(pathOrUrl);
  }

  const pending = inFlightImageRequests.get(pathOrUrl);
  if (pending) return pending;

  const requestPromise = (async () => {
    const separator = resolved.includes('?') ? '&' : '?';
    const signedEndpoint = `${resolved}${separator}signed=true`;

    const token = await getValidFirebaseToken(false);
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(signedEndpoint, {
      headers,
      cache: 'no-store'
    });
    if (!res.ok) {
      return '';
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (data?.url) {
        setBoundedImageCache(pathOrUrl, data.url);
        return data.url;
      }
    }

    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    setBoundedImageCache(pathOrUrl, objUrl);
    return objUrl;
  })().finally(() => {
    inFlightImageRequests.delete(pathOrUrl);
  });

  inFlightImageRequests.set(pathOrUrl, requestPromise);
  return requestPromise;
}

let isRedirectingToLogin = false;

async function handleUnauthorizedSession(skipRedirect = false) {
  for (const entry of signedImageUrlCache.values()) {
    revokeIfBlobUrl(entry?.url);
  }
  signedImageUrlCache.clear();
  if (typeof window === 'undefined') {
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }

  if (auth?.currentUser) {
    await signOut(auth).catch(() => {});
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
  headers['X-Requested-With'] = headers['X-Requested-With'] || 'XMLHttpRequest';

  if (!headers.Authorization && !headers.authorization) {
    const token = await getValidFirebaseToken(retried);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(url, {
      ...fetchRest,
      method,
      headers,
      cache: fetchRest.cache || 'no-store'
    });
  } catch (networkErr) {
    if (networkErr?.name === 'AbortError') {
      throw networkErr;
    }
    console.error('[AuthDiag] Network failure calling API:', { url, method });
    const err = new Error('Unable to reach Dossier backend service. Please verify connectivity.');
    err.cause = networkErr;
    err.status = 0;
    throw err;
  }

  // On 401, force one Firebase ID token refresh and retry once safely (never loop)
  if (response.status === 401 && !retried && !skipRefresh) {
    const refreshedToken = await getValidFirebaseToken(true).catch(() => null);
    if (refreshedToken) {
      const retryHeaders = { ...customHeaders, Authorization: `Bearer ${refreshedToken}` };
      return executeAuthenticatedFetch(
        url,
        { ...options, headers: retryHeaders },
        { retried: true }
      );
    }
  }

  if (response.status === 401) {
    if (skipAuthRedirect) {
      return response;
    }
    await handleUnauthorizedSession(skipAuthRedirect);
  }

  return response;
}

export async function apiFetch(endpoint, options = {}) {
  const url = resolveApiUrl(endpoint);
  const method = String(options.method || 'GET').toUpperCase();
  const canCoalesce =
    method === 'GET' &&
    !options.signal &&
    !options.headers &&
    !options.skipRefresh &&
    !options.skipAuthRedirect;

  if (canCoalesce && inFlightGetRequests.has(url)) {
    return inFlightGetRequests.get(url);
  }

  const exec = (async () => {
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
  })();

  if (canCoalesce) {
    inFlightGetRequests.set(url, exec);
    try {
      return await exec;
    } finally {
      inFlightGetRequests.delete(url);
    }
  }
  return exec;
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

export function resetSignedUrlCache() {
  for (const entry of signedImageUrlCache.values()) {
    revokeIfBlobUrl(entry?.url);
  }
  signedImageUrlCache.clear();
  inFlightImageRequests.clear();
}
