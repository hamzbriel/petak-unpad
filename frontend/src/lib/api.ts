import type {
  FacilitiesApiResponse,
  Facility,
  HealthResponse,
  LocationsApiResponse,
} from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
const BACKEND_ORIGIN = import.meta.env.VITE_BACKEND_ORIGIN || new URL(API_BASE_URL).origin;

export type CurrentUser = {
  id: number;
  display_name: string;
  email: string;
  avatar_url: string | null;
  role: 'USER' | 'SARPRAS_ADMIN';
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function resolveBackendAssetUrl(path: string): string {
  return new URL(path, BACKEND_ORIGIN).toString();
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'string' &&
    'timestamp' in value &&
    typeof value.timestamp === 'string'
  );
}

type ApiErrorPayload = { message: string } | { error: { message: string } };

function isApiError(value: unknown): value is ApiErrorPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  if ('message' in value && typeof value.message === 'string') {
    return true;
  }

  return (
    'error' in value &&
    typeof value.error === 'object' &&
    value.error !== null &&
    'message' in value.error &&
    typeof value.error.message === 'string'
  );
}

function getErrorMessage(value: unknown): string {
  if (!isApiError(value)) {
    return 'Request failed';
  }

  if ('message' in value) {
    return value.message;
  }

  return value.error.message;
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const requestPath = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const response = await fetch(requestPath, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    if (response.status === 401 && !requestPath.endsWith('/health')) {
      window.dispatchEvent(new Event('petak:session-expired'));
    }

    const errorPayload: unknown = await response.json().catch(() => null);
    throw new ApiError(getErrorMessage(errorPayload), response.status);
  }

  return (await response.json()) as T;
}

function getCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

async function ensureCsrfCookie(): Promise<string> {
  const response = await fetch(`${BACKEND_ORIGIN}/sanctum/csrf-cookie`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new ApiError('CSRF token could not be initialized', response.status);
  }

  const token = getCookie('XSRF-TOKEN');

  if (!token) {
    throw new Error('CSRF cookie is missing');
  }

  return token;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const payload: unknown = await requestJson('/health');
  if (!isHealthResponse(payload)) {
    throw new Error('Health check response is invalid');
  }

  return payload;
}

export async function fetchFacilities(params: Record<string, string | number | undefined> = {}): Promise<FacilitiesApiResponse> {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  const queryString = searchParams.toString();
  return requestJson<FacilitiesApiResponse>(`/facilities${queryString ? `?${queryString}` : ''}`);
}

export async function fetchFacility(facilityId: string): Promise<{ data: Facility }> {
  return requestJson<{ data: Facility }>(`/facilities/${encodeURIComponent(facilityId)}`);
}

export async function fetchLocations(): Promise<LocationsApiResponse> {
  return requestJson<LocationsApiResponse>('/locations');
}

export async function fetchCurrentUser(): Promise<CurrentUser> {
  const payload = await requestJson<{ data: CurrentUser }>('/me');
  return payload.data;
}

export async function logoutUser(): Promise<void> {
  const csrfToken = await ensureCsrfCookie();
  await requestJson('/logout', {
    method: 'POST',
    headers: {
      'X-XSRF-TOKEN': csrfToken,
    },
  });
}

export function getGoogleLoginUrl(returnTo: string): string {
  const url = new URL('/auth/google/redirect', BACKEND_ORIGIN);
  url.searchParams.set('return_to', returnTo);
  return url.toString();
}
