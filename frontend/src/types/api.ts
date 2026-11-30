export interface HealthResponse {
  status: string;
  timestamp: string;
}

export interface Amenity {
  id: string;
  key: string;
  label: string;
}

export interface FacilityImage {
  id: string;
  facility_id: string;
  path: string;
  alt_text?: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface FacilityLocation {
  id: string;
  name: string;
  building?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  is_active: boolean;
  facilities_count?: number;
}

export interface Faculty {
  id: string;
  code: string;
  name: string;
  color: string;
  secondary_color: string;
  sort_order: number;
  is_active: boolean;
  facilities_count?: number;
}

export interface Facility {
  id: string;
  name: string;
  slug: string;
  kind: string;
  description?: string | null;
  capacity: number;
  condition: string;
  status: string;
  bookable: boolean;
  opens_at?: string | null;
  closes_at?: string | null;
  min_duration_minutes?: number;
  max_duration_minutes?: number;
  lead_hours?: number;
  horizon_days?: number;
  faculty_id?: string | null;
  location_id?: string;
  faculty?: Faculty | null;
  location?: FacilityLocation | null;
  amenities: Amenity[];
  images: FacilityImage[];
}

export interface FacilitiesApiResponse {
  data: Facility[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
  };
}

export interface RecommendedFacility extends Facility {
  pending_count: number;
  matched_amenity_count: number;
}

export interface RecommendationsResponse {
  data: RecommendedFacility[];
  meta: {
    participants: number;
    start_at: string;
    end_at: string;
    timezone: 'Asia/Jakarta';
    result_count: number;
  };
}

export interface LocationsApiResponse {
  data: FacilityLocation[];
}

export interface FacultiesApiResponse {
  data: Faculty[];
}

export interface AvailabilityInterval {
  starts_at: string;
  ends_at: string;
  type: 'BOOKING' | 'CLOSURE';
  label: string;
}

export interface FacilityAvailability {
  facility_id: string;
  facility_name: string;
  timezone: 'Asia/Jakarta';
  range: {
    start_at: string;
    end_at: string;
  };
  operating_hours: {
    opens_at: string;
    closes_at: string;
  };
  blocked_intervals: AvailabilityInterval[];
  pending_count: number;
}

export interface CalendarEvent extends AvailabilityInterval {
  id: string;
  facility_id: string;
  facility_name: string;
}

export interface CalendarResponse {
  data: CalendarEvent[];
  meta: {
    timezone: 'Asia/Jakarta';
    start_at: string;
    end_at: string;
  };
}

export type BookingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';

export interface BookingStatusEvent {
  from_status: BookingStatus | null;
  to_status: BookingStatus;
  created_at: string;
  reason: string | null;
}

export interface Booking {
  id: string;
  ticket_number: string;
  status: BookingStatus;
  facility_id: string;
  facility_name: string;
  title: string;
  organizer: string;
  pic_name: string;
  pic_campus_id: string;
  participants: number;
  description: string | null;
  rejection_reason: string | null;
  starts_at: string;
  ends_at: string;
  document_name: string | null;
  submitted_at: string;
  status_events: BookingStatusEvent[];
  can_cancel: boolean;
  ticket_available: boolean;
}

export interface BookingSummary {
  id: string;
  ticket_number: string;
  status: BookingStatus;
  facility_id: string;
  facility_name: string;
  title: string;
  participants: number;
  starts_at: string;
  ends_at: string;
  document_name: string | null;
  submitted_at: string;
}

export interface BookingNotificationData {
  booking_id: string;
  ticket_number: string;
  title: string;
  facility_name: string | null;
  status: BookingStatus;
  message: string;
  reason: string | null;
}

export interface UserNotification {
  id: string;
  type: string;
  data: BookingNotificationData;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsResponse {
  data: UserNotification[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    unread_count: number;
  };
}

export interface PublicTicketVerification {
  valid: boolean;
  status: BookingStatus | 'INVALID';
  facility_name: string | null;
  title: string | null;
  starts_at: string | null;
  ends_at: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
  };
}

export interface AdminOverview {
  pending: number;
  approved: number;
  rejected: number;
  active_closures: number;
}

export interface AdminBookingSummary extends BookingSummary {
  organizer: string;
}

export interface AdminBookingDetail extends Booking {
  organizer: string;
  submitter: { id: number; name: string } | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
}

export interface FacilityClosure {
  id: string;
  facility_id: string;
  facility_name?: string;
  starts_at: string;
  ends_at: string;
  reason: string;
  cancelled_at: string | null;
}

export interface CampusEvent {
  id: string;
  title: string;
  description: string | null;
  facility_name: string;
  starts_at: string;
  ends_at: string;
}

export interface CampusEventsResponse {
  data: CampusEvent[];
  meta: {
    total: number;
    per_page: number;
    timezone: string;
  };
}

export interface AdminCampusEvent extends CampusEvent {
  facility_id: string;
  cancelled_at: string | null;
}

export interface AdminCampusEventsResponse {
  data: AdminCampusEvent[];
  meta: {
    total: number;
    facilities: { id: string; name: string }[];
  };
}
