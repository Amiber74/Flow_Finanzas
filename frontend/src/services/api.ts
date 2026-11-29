const rawApiUrl = import.meta.env.VITE_API_URL;
const BASE_URL = (
  rawApiUrl === undefined ? 'http://localhost:3003' : rawApiUrl
)
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const AUTH_TOKEN_STORAGE_KEY = 'ff_session_token';

let memoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

function readInitialToken(): string | null {
  try {
    return window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  if (memoryToken === null) {
    memoryToken = readInitialToken();
  }
  return memoryToken;
}

export function setAuthToken(token: string): void {
  memoryToken = token;
  try {
    window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Fallback solo en memoria si sessionStorage está restringido
  }
}

export function clearAuthToken(): void {
  memoryToken = null;
  try {
    window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && path !== '/api/auth/login') {
    clearAuthToken();
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    let errorMessage = `Error ${response.status}`;
    try {
      const body = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(body.message)) {
        errorMessage = body.message.join(', ');
      } else if (body.message) {
        errorMessage = body.message;
      }
    } catch {
      // Mantener mensaje HTTP genérico si el cuerpo no es JSON
    }
    throw new ApiError(response.status, errorMessage);
  }

  const text = await response.text();
  if (!text) {
    return null as T;
  }
  return JSON.parse(text) as T;
}

export const apiClient = {
  baseUrl: BASE_URL,
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
