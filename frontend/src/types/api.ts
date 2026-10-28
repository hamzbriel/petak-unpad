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
  location_id?: string;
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

export interface LocationsApiResponse {
  data: FacilityLocation[];
}
