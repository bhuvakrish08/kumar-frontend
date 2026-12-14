function getBaseApiUrl() {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== 'undefined') {
    // Route all browser API calls same-origin through Next.js (/api/...) so HttpOnly
    // session cookies remain strictly first-party and are not blocked across domains.
    return '';
  }
  return (envUrl || 'http://localhost:5000').replace(/\/+$/, '');
}

export function resolveApiUrl(endpoint) {
  let url;
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    url = endpoint;
  } else {
    const base = getBaseApiUrl();
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    if (!base) {
      url = cleanEndpoint.startsWith('/api/v1/') ? cleanEndpoint : `/api/v1${cleanEndpoint}`;
    } else if (base.endsWith('/api/v1')) {
      url = `${base}${cleanEndpoint}`;
    } else if (cleanEndpoint.startsWith('/api/v1/')) {
      url = `${base}${cleanEndpoint}`;
    } else {
      url = `${base}/api/v1${cleanEndpoint}`;
    }
  }

  // Prevent Mixed Content errors: upgrade HTTP to HTTPS on HTTPS pages
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && url.startsWith('http://')) {
    url = url.replace(/^http:\/\//, 'https://');
  }

  return url;
}

export function getImageUrl(pathOrUrl) {
  if (!pathOrUrl) return '';

  let cleanPath = pathOrUrl;
  // Convert gs://bucket/path or raw Firebase Storage object paths to authenticated backend proxy path
  if (cleanPath.startsWith('gs://')) {
    const withoutScheme = cleanPath.replace(/^gs:\/\/[^/]+\//, '');
    cleanPath = `/api/v1/upload/files/${encodeURIComponent(withoutScheme)}`;
  } else if (cleanPath.startsWith('users/') && !cleanPath.startsWith('/')) {
    cleanPath = `/api/v1/upload/files/${encodeURIComponent(cleanPath)}`;
  }

  // If stored in DB with http://localhost:5000/uploads/... or http://127.0.0.1:5000/uploads/...
  // strip the domain prefix so it uses the active API_BASE_URL or relative HTTPS path
  if (cleanPath.startsWith('http://localhost:5000') || cleanPath.startsWith('https://localhost:5000') ||
      cleanPath.startsWith('http://127.0.0.1:5000') || cleanPath.startsWith('https://127.0.0.1:5000')) {
    cleanPath = cleanPath.replace(/^https?:\/\/(localhost|127\.0\.0\.1):5000/, '');
  }

  const configuredBackend = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  if (configuredBackend && cleanPath.startsWith(`${configuredBackend}/`)) {
    cleanPath = cleanPath.slice(configuredBackend.length);
  }

  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    // If page is HTTPS but URL is HTTP, attempt protocol upgrade to avoid Mixed Content
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && cleanPath.startsWith('http://')) {
      return cleanPath.replace(/^http:\/\//, 'https://');
    }
    return cleanPath;
  }

  const base = getBaseApiUrl();
  const formattedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;

  let fullUrl = base ? `${base}${formattedPath}` : formattedPath;
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && fullUrl.startsWith('http://')) {
    fullUrl = fullUrl.replace(/^http:\/\//, 'https://');
  }

  return fullUrl;
}

let isRedirectingToLogin = false;

function handleUnauthorizedRedirect() {
  if (
    typeof window !== 'undefined' &&
    window.location.pathname !== '/' &&
    window.location.pathname !== '/login'
  ) {
    if (!isRedirectingToLogin) {
      isRedirectingToLogin = true;
      window.location.href = '/';
    }
    throw new Error('Unauthorized');
  }
}

export async function apiFetch(endpoint, options = {}) {
  const url = resolveApiUrl(endpoint);

  const defaultHeaders = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  // Strictly use secure HttpOnly cookies (credentials: 'include') - no token in localStorage
  const response = await fetch(url, {
    ...options,
    headers: defaultHeaders,
    credentials: 'include',
    cache: options.cache || 'no-store'
  });

  if (response.status === 401) {
    handleUnauthorizedRedirect();
  }

  if (response.ok && (endpoint.includes('/auth/login') || endpoint.includes('/auth/register'))) {
    isRedirectingToLogin = false;
  }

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

  if (!response.ok) {
    const snippet = rawText
      ? rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
      : '';
    throw new Error(
      data?.error ||
      data?.message ||
      (snippet ? `HTTP ${response.status}: ${snippet}` : `Request failed with status ${response.status}`)
    );
  }

  return data;
}

/**
 * Executes a streaming fetch with real-time SSE event updates
 */
export async function apiStreamFetch(endpoint, options = {}, onProgress = null) {
  const url = resolveApiUrl(endpoint);

  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream, application/json',
    ...(options.headers || {})
  };

  const response = await fetch(url, {
    ...options,
    headers: defaultHeaders,
    credentials: 'include'
  });

  if (response.status === 401) {
    handleUnauthorizedRedirect();
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !response.body) {
    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }
    if (!response.ok) {
      throw new Error(data?.error || data?.message || `Request failed with status ${response.status}`);
    }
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

  if (streamError) {
    throw streamError;
  }

  if (!finalResult) {
    throw new Error('Incomplete response received from server');
  }

  return finalResult;
}

export async function apiUploadFile(file) {
  const url = resolveApiUrl('/upload');
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(url, {
    method: 'POST',
    body: formData,
    credentials: 'include'
  });

  if (response.status === 401) {
    handleUnauthorizedRedirect();
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || 'File upload failed');
  }

  return data;
}
