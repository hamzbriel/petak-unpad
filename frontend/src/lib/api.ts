import type {
  FacilitiesApiResponse,
  Facility,
  HealthResponse,
  LocationsApiResponse,
} from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
const BACKEND_ORIGIN = import.meta.env.VITE_BACKEND_ORIGIN || new URL(API_BASE_URL).origin;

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

function isApiError(value: unknown): value is { message: string } {
  return typeof value === 'object' && value !== null && 'message' in value && typeof value.message === 'string';
}

async function requestJson<T>(path: string): Promise<T> {
  const requestPath = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const response = await fetch(requestPath);

  if (!response.ok) {
    const errorPayload: unknown = await response.json().catch(() => null);
    throw new Error(isApiError(errorPayload) ? errorPayload.message : 'Request failed');
  }

  return (await response.json()) as T;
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
