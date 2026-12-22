import { demoRole, exitDemo } from '../features/demo/session.ts';
import type {
  FacilitiesApiResponse,
  Facility,
  FacilityAvailability,
  CalendarResponse,
  Booking,
  BookingSummary,
  HealthResponse,
  FacultiesApiResponse,
  LocationsApiResponse,
  PaginatedResponse,
  AdminOverview,
  AdminBookingSummary,
  AdminBookingDetail,
  FacilityClosure,
  NotificationsResponse,
  PublicTicketVerification,
  RecommendationsResponse,
  CampusEventsResponse,
  AdminCampusEventsResponse,
  AdminCampusEvent,
} from '../types/api';

const DEFAULT_BACKEND_ORIGIN = import.meta.env?.DEV ? 'http://localhost:8000' : window.location.origin;
const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || `${DEFAULT_BACKEND_ORIGIN}/api/v1`;
const BACKEND_ORIGIN = import.meta.env?.VITE_BACKEND_ORIGIN || new URL(API_BASE_URL, window.location.origin).origin;

export type CurrentUser = {
  id: number;
  display_name: string;
  email: string;
  avatar_url: string | null;
  role: 'USER' | 'SARPRAS_ADMIN';
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly fields: Record<string, string[]>;

  constructor(message: string, status: number, code: string | null = null, fields: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function resolveBackendAssetUrl(path: string): string {
  if (demoRole) return new URL('../assets/figma/auditorium-bale-santika.png', import.meta.url).href;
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

function parseApiError(value: unknown, status: number): ApiError {
  if (typeof value !== 'object' || value === null) {
    return new ApiError('Permintaan gagal. Coba lagi.', status);
  }

  const root = value as Record<string, unknown>;
  const nested = typeof root.error === 'object' && root.error !== null
    ? root.error as Record<string, unknown>
    : root;
  const message = typeof nested.message === 'string' ? nested.message : 'Permintaan gagal. Coba lagi.';
  const code = typeof nested.code === 'string' ? nested.code : null;
  const details = typeof nested.details === 'object' && nested.details !== null
    ? nested.details as Record<string, unknown>
    : {};
  const rawFields = details.fields ?? root.errors;
  const fields: Record<string, string[]> = {};

  if (typeof rawFields === 'object' && rawFields !== null) {
    Object.entries(rawFields).forEach(([key, messages]) => {
      if (Array.isArray(messages)) {
        fields[key] = messages.filter((item): item is string => typeof item === 'string');
      }
    });
  }

  return new ApiError(message, status, code, fields);
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (demoRole) {
    const { demoRequest } = await import('../features/demo/transport.ts');
    return demoRequest(path, options) as T;
  }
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
    throw parseApiError(errorPayload, response.status);
  }

  return (await response.json()) as T;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

function getCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

async function ensureCsrfCookie(): Promise<string> {
  if (demoRole) return '';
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

export async function fetchCampusEvents(perPage = 4): Promise<CampusEventsResponse> {
  return requestJson(`/events${buildQuery({ per_page: perPage })}`);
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

export async function fetchRecommendations(params: {
  participants: number;
  start_at: string;
  end_at: string;
  location_id?: string;
  amenity_ids?: string[];
}): Promise<RecommendationsResponse> {
  const searchParams = new URLSearchParams({
    participants: String(params.participants),
    start_at: params.start_at,
    end_at: params.end_at,
  });

  if (params.location_id) {
    searchParams.set('location_id', params.location_id);
  }
  params.amenity_ids?.forEach((amenityId) => searchParams.append('amenity_ids[]', amenityId));

  return requestJson<RecommendationsResponse>(`/recommendations?${searchParams.toString()}`);
}

export async function fetchFaculties(): Promise<FacultiesApiResponse> {
  return requestJson<FacultiesApiResponse>('/faculties');
}

export async function fetchFacility(facilityId: string): Promise<{ data: Facility }> {
  return requestJson<{ data: Facility }>(`/facilities/${encodeURIComponent(facilityId)}`);
}

export async function fetchLocations(): Promise<LocationsApiResponse> {
  return requestJson<LocationsApiResponse>('/locations');
}

export async function fetchAvailability(
  facilityId: string,
  startAt: string,
  endAt: string,
): Promise<{ data: FacilityAvailability }> {
  const query = buildQuery({ start_at: startAt, end_at: endAt });
  return requestJson(`/facilities/${encodeURIComponent(facilityId)}/availability${query}`);
}

export async function fetchCalendar(params: {
  facility_id?: string;
  start_at: string;
  end_at: string;
}): Promise<CalendarResponse> {
  return requestJson(`/calendar${buildQuery(params)}`);
}

export async function createBooking(formData: FormData, idempotencyKey: string): Promise<{ data: Booking }> {
  const csrfToken = await ensureCsrfCookie();
  return requestJson('/bookings', {
    method: 'POST',
    headers: {
      'X-XSRF-TOKEN': csrfToken,
      'Idempotency-Key': idempotencyKey,
    },
    body: formData,
  });
}

export async function fetchBookings(params: {
  status?: string;
  page?: number;
  per_page?: number;
} = {}): Promise<PaginatedResponse<BookingSummary>> {
  return requestJson(`/bookings${buildQuery(params)}`);
}

export async function fetchBooking(bookingId: string): Promise<{ data: Booking }> {
  return requestJson(`/bookings/${encodeURIComponent(bookingId)}`);
}

export async function cancelBooking(bookingId: string, reason?: string): Promise<{ data: Pick<Booking, 'id' | 'status' | 'can_cancel' | 'ticket_available'> }> {
  return sessionMutation(`/bookings/${encodeURIComponent(bookingId)}/cancel`, 'POST', { reason });
}

export async function downloadBookingTicketPdf(bookingId: string): Promise<Blob> {
  return fetchPrivatePdf(`/bookings/${encodeURIComponent(bookingId)}/ticket.pdf`);
}

export async function fetchNotifications(params: {
  page?: number;
  per_page?: number;
} = {}): Promise<NotificationsResponse> {
  return requestJson(`/notifications${buildQuery(params)}`);
}

export async function markNotificationRead(notificationId: string): Promise<{ data: { id: string; read_at: string } }> {
  return sessionMutation(`/notifications/${encodeURIComponent(notificationId)}/read`, 'PATCH');
}

export async function markAllNotificationsRead(): Promise<{ data: { unread_count: number } }> {
  return sessionMutation('/notifications/read-all', 'POST');
}

export async function verifyPublicTicket(token: string): Promise<{ data: PublicTicketVerification }> {
  return requestJson(`/public/tickets/verify/${encodeURIComponent(token)}`);
}

export async function downloadBookingDocument(bookingId: string): Promise<Blob> {
  return fetchPrivatePdf(`/bookings/${encodeURIComponent(bookingId)}/document`);
}

export async function previewBookingDocument(bookingId: string): Promise<Blob> {
  return fetchPrivatePdf(`/bookings/${encodeURIComponent(bookingId)}/document/preview`);
}

export async function fetchCurrentUser(): Promise<CurrentUser> {
  const payload = await requestJson<{ data: CurrentUser }>('/me');
  return payload.data;
}

export async function logoutUser(): Promise<void> {
  if (demoRole) return exitDemo();
  const csrfToken = await ensureCsrfCookie();
  await requestJson('/logout', {
    method: 'POST',
    headers: {
      'X-XSRF-TOKEN': csrfToken,
    },
  });
}

async function adminMutation<T>(path: string, body: object = {}): Promise<T> {
  const csrfToken = await ensureCsrfCookie();
  return requestJson<T>(path, {
    method: 'POST',
    headers: {
      'X-XSRF-TOKEN': csrfToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function sessionMutation<T>(path: string, method: 'POST' | 'PATCH', body?: object): Promise<T> {
  const csrfToken = await ensureCsrfCookie();
  return requestJson<T>(path, {
    method,
    headers: {
      'X-XSRF-TOKEN': csrfToken,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

export async function fetchAdminOverview(): Promise<{ data: AdminOverview }> {
  return requestJson('/admin/overview');
}

export async function fetchAdminBookings(params: {
  status?: string;
  facility_id?: string;
  page?: number;
  per_page?: number;
} = {}): Promise<PaginatedResponse<AdminBookingSummary>> {
  return requestJson(`/admin/bookings${buildQuery(params)}`);
}

export async function fetchAdminBooking(bookingId: string): Promise<{ data: AdminBookingDetail }> {
  return requestJson(`/admin/bookings/${encodeURIComponent(bookingId)}`);
}

export async function downloadAdminBookingDocument(bookingId: string): Promise<Blob> {
  return fetchPrivatePdf(`/admin/bookings/${encodeURIComponent(bookingId)}/document`);
}

export async function previewAdminBookingDocument(bookingId: string): Promise<Blob> {
  return fetchPrivatePdf(`/admin/bookings/${encodeURIComponent(bookingId)}/document/preview`);
}

async function fetchPrivatePdf(path: string): Promise<Blob> {
  if (demoRole) {
    const { demoPdf } = await import('../features/demo/transport.ts');
    return demoPdf(path);
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: { Accept: 'application/pdf, application/json' },
  });
  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new Event('petak:session-expired'));
    }
    const errorPayload: unknown = await response.json().catch(() => null);
    throw parseApiError(errorPayload, response.status);
  }
  return response.blob();
}

export async function approveAdminBooking(bookingId: string): Promise<{ data: AdminBookingDetail }> {
  return adminMutation(`/admin/bookings/${encodeURIComponent(bookingId)}/approve`);
}

export async function rejectAdminBooking(bookingId: string, reason: string): Promise<{ data: AdminBookingDetail }> {
  return adminMutation(`/admin/bookings/${encodeURIComponent(bookingId)}/reject`, { reason });
}

export async function fetchAdminClosures(): Promise<PaginatedResponse<FacilityClosure>> {
  return requestJson('/admin/closures');
}

export async function createAdminClosure(payload: {
  facility_id: string;
  starts_at: string;
  ends_at: string;
  reason: string;
}): Promise<{ data: FacilityClosure }> {
  return adminMutation('/admin/closures', payload);
}

export async function cancelAdminClosure(closureId: string): Promise<{ data: FacilityClosure }> {
  return adminMutation(`/admin/closures/${encodeURIComponent(closureId)}/cancel`);
}

export async function fetchAdminCampusEvents(): Promise<AdminCampusEventsResponse> {
  return requestJson('/admin/events');
}

export async function createAdminCampusEvent(payload: {
  facility_id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
}): Promise<{ data: AdminCampusEvent }> {
  return adminMutation('/admin/events', payload);
}

export async function cancelAdminCampusEvent(eventId: string): Promise<{ data: AdminCampusEvent }> {
  return adminMutation(`/admin/events/${encodeURIComponent(eventId)}/cancel`);
}

export function getGoogleLoginUrl(returnTo: string): string {
  const url = new URL('/auth/google/redirect', BACKEND_ORIGIN);
  url.searchParams.set('return_to', returnTo);
  return url.toString();
}
