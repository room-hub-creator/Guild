const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const AUTH_PROVIDER = (import.meta.env.VITE_AUTH_PROVIDER || 'custom').trim().toLowerCase();

let inMemoryBearerToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setAuthToken(token: string | null): void {
  inMemoryBearerToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function buildApiUrl(path: string): string {
  if (!RAW_API_BASE_URL) {
    return path;
  }
  // If VITE_API_BASE_URL is e.g. http://localhost:5000/api and path is /api/auth/login,
  // avoid producing /api/api/auth/login.
  if (RAW_API_BASE_URL.endsWith('/api') && path.startsWith('/api/')) {
    return `${RAW_API_BASE_URL}${path.slice(4)}`;
  }
  if (RAW_API_BASE_URL.endsWith('/api') && path === '/api') {
    return RAW_API_BASE_URL;
  }
  return `${RAW_API_BASE_URL}${path}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  skipAuthRedirect = false,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const response = await fetch(buildApiUrl(path), {
    ...options,
    headers,
  });

  if (response.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
    unauthorizedHandler();
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}
