import { useEffect, useState, type FormEvent } from 'react';
import { ActionLink, Badge, Button, Card, Dialog, EmptyState, ErrorState, Input, LoadingState, Select } from '../components/ui';
import recommendationSearchIcon from '../assets/icons/recommendations-search.svg';
import {
  ApiError,
  fetchFacilities,
  fetchLocations,
  fetchRecommendations,
  resolveBackendAssetUrl,
} from '../lib/api';
import {
  addCalendarDays,
  formatJakartaDateTimeRange,
  jakartaDateTimeToUtc,
  jakartaTodayKey,
} from '../lib/jakartaTime';
import type { Amenity, FacilityLocation, RecommendedFacility } from '../types/api';
import '../features/recommendations/recommendations.css';

type RecommendationCriteria = {
  participants: string;
  start_date: string;
  end_date: string;
  starts_at: string;
  ends_at: string;
  location_id: string;
  amenity_ids: string[];
};

const initialDate = jakartaTodayKey();
const maxDurationMilliseconds = 7 * 24 * 60 * 60 * 1000;
const defaultCriteria: RecommendationCriteria = {
  participants: '100',
  start_date: addCalendarDays(initialDate, 2),
  end_date: addCalendarDays(initialDate, 2),
  starts_at: '09:00',
  ends_at: '10:00',
  location_id: '',
  amenity_ids: [],
};

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 422) {
    return 'Kriteria tidak valid. Periksa jumlah peserta dan rentang waktu yang dipilih.';
  }

  return 'Rekomendasi fasilitas tidak dapat dimuat. Periksa koneksi lalu coba lagi.';
}

function formatRequestedRange(criteria: RecommendationCriteria): string {
  const startsAt = jakartaDateTimeToUtc(criteria.start_date, criteria.starts_at);
  const endsAt = jakartaDateTimeToUtc(criteria.end_date, criteria.ends_at);

  return formatJakartaDateTimeRange(startsAt, endsAt);
}

function FacilityPhoto({ facility }: { facility: RecommendedFacility }) {
  const [failed, setFailed] = useState(false);
  const image = facility.images.find((item) => item.is_primary) ?? facility.images[0];

  if (!image || failed) {
    return (
      <div className="recommendation-result__photo recommendation-result__photo--empty">
        <span>{image ? 'Foto fasilitas tidak dapat dimuat' : 'Foto fasilitas'}</span>
      </div>
    );
  }

  return (
    <img
      className="recommendation-result__photo"
      src={resolveBackendAssetUrl(image.path)}
      alt={image.alt_text || facility.name}
      onError={() => setFailed(true)}
    />
  );
}

function RecommendationCard({
  facility,
  index,
  criteria,
}: {
  facility: RecommendedFacility;
  index: number;
  criteria: RecommendationCriteria;
}) {
  const query = new URLSearchParams({
    facility_id: facility.id,
    start_date: criteria.start_date,
    end_date: criteria.end_date,
    starts_at: criteria.starts_at,
    ends_at: criteria.ends_at,
    participants: criteria.participants,
  });
  const location = facility.location?.building ?? facility.location?.name ?? facility.faculty?.name;
  const availability = `Tersedia ${formatRequestedRange(criteria)}`;

  return (
    <Card className="recommendation-result">
      <FacilityPhoto facility={facility} />
      <div className="recommendation-result__content">
        <div className="recommendation-result__badges">
          <Badge className={index === 0 ? 'recommendation-result__badge--best' : 'recommendation-result__badge--available'}>
            {index === 0 ? 'Paling sesuai' : availability}
          </Badge>
        </div>
        <h2>{facility.name}</h2>
        <p className="recommendation-result__meta">
          Kapasitas: {facility.capacity}{location ? ` · ${location}` : ''}
        </p>
        {facility.pending_count > 0 && (
          <p className="recommendation-result__pending" role="note">
            {facility.pending_count} pengajuan masih menunggu; slot belum terjamin.
          </p>
        )}
        <ActionLink
          href={`/app/bookings/new?${query.toString()}`}
          variant={index === 0 ? 'primary' : 'outline'}
          className="recommendation-result__action"
        >
          Ajukan Peminjaman
        </ActionLink>
      </div>
    </Card>
  );
}

export function RecommendationsPage() {
  const [criteria, setCriteria] = useState<RecommendationCriteria>(() => ({ ...defaultCriteria }));
  const [appliedCriteria, setAppliedCriteria] = useState<RecommendationCriteria>(() => ({ ...defaultCriteria }));
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [criteriaError, setCriteriaError] = useState<string | null>(null);
  const [locations, setLocations] = useState<FacilityLocation[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [filterOptionsError, setFilterOptionsError] = useState<string | null>(null);
  const [results, setResults] = useState<RecommendedFacility[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void Promise.all([fetchFacilities({ per_page: 100 }), fetchLocations()])
      .then(([facilityResponse, locationResponse]) => {
        if (!active) {
          return;
        }

        const amenityOptions = new Map<string, Amenity>();
        facilityResponse.data.forEach((facility) => {
          facility.amenities.forEach((amenity) => amenityOptions.set(amenity.id, amenity));
        });

        setAmenities([...amenityOptions.values()].sort((left, right) => left.label.localeCompare(right.label)));
        setLocations(locationResponse.data);
        setFilterOptionsError(null);
      })
      .catch(() => {
        if (active) {
          setFilterOptionsError('Pilihan lokasi dan fasilitas pendukung tidak dapat dimuat.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const startsAt = jakartaDateTimeToUtc(appliedCriteria.start_date, appliedCriteria.starts_at);
    const endsAt = jakartaDateTimeToUtc(appliedCriteria.end_date, appliedCriteria.ends_at);

    void fetchRecommendations({
      participants: Number(appliedCriteria.participants),
      start_at: startsAt,
      end_at: endsAt,
      location_id: appliedCriteria.location_id || undefined,
      amenity_ids: appliedCriteria.amenity_ids,
    })
      .then((response) => {
        if (active) {
          setResults(response.data);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [appliedCriteria]);

  function submitCriteria(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const participants = Number(criteria.participants);

    if (!Number.isInteger(participants) || participants < 1 || participants > 100000) {
      setCriteriaError('Jumlah peserta harus berupa bilangan bulat antara 1 dan 100.000.');
      return;
    }

    if (!criteria.start_date || !criteria.end_date || !criteria.starts_at || !criteria.ends_at) {
      setCriteriaError('Tanggal mulai, tanggal selesai, dan waktu wajib diisi.');
      return;
    }

    const startTimestamp = Date.parse(jakartaDateTimeToUtc(criteria.start_date, criteria.starts_at));
    const endTimestamp = Date.parse(jakartaDateTimeToUtc(criteria.end_date, criteria.ends_at));

    if (startTimestamp <= Date.now()) {
      setCriteriaError('Pilih tanggal dan waktu mulai yang belum lewat (WIB).');
      return;
    }
    if (startTimestamp % 900000 !== 0) {
      setCriteriaError('Waktu mulai harus mengikuti kelipatan 15 menit.');
      return;
    }
    if (startTimestamp >= endTimestamp) {
      setCriteriaError('Waktu selesai harus setelah waktu mulai.');
      return;
    }
    if (endTimestamp - startTimestamp > maxDurationMilliseconds) {
      setCriteriaError('Rentang rekomendasi maksimal 7 hari berturut-turut.');
      return;
    }

    setCriteriaError(null);
    setIsLoading(true);
    setError(null);
    setAppliedCriteria({ ...criteria, amenity_ids: [...criteria.amenity_ids] });
    setIsDialogOpen(false);
  }

  function toggleAmenity(amenityId: string) {
    setCriteria((current) => ({
      ...current,
      amenity_ids: current.amenity_ids.includes(amenityId)
        ? current.amenity_ids.filter((id) => id !== amenityId)
        : [...current.amenity_ids, amenityId],
    }));
  }

  function retryRecommendations() {
    setIsLoading(true);
    setError(null);
    setAppliedCriteria((current) => ({ ...current, amenity_ids: [...current.amenity_ids] }));
  }

  return (
    <div className="recommendations-page">
      <p className="recommendations-page__breadcrumb">Pencarian / Rekomendasi Pintar</p>

      <section className="recommendation-criteria" aria-label="Kriteria rekomendasi">
        <div className="recommendation-criteria__summary">
          <div className="recommendation-criteria__item">
            <span>Jumlah Peserta</span>
            <strong>{appliedCriteria.participants} orang</strong>
          </div>
          <div className="recommendation-criteria__item recommendation-criteria__item--schedule">
            <span>Tanggal &amp; Waktu</span>
            <strong>
              {formatRequestedRange(appliedCriteria)}
            </strong>
          </div>
        </div>
        <Button
          className="recommendation-criteria__edit"
          aria-label="Ubah kriteria rekomendasi"
          onClick={() => {
            setCriteria({ ...appliedCriteria, amenity_ids: [...appliedCriteria.amenity_ids] });
            setCriteriaError(null);
            setIsDialogOpen(true);
          }}
        >
          <img src={recommendationSearchIcon} alt="" aria-hidden="true" />
        </Button>
      </section>

      <section className="recommendation-results" aria-labelledby="recommendation-results-title" aria-live="polite">
        <header className="recommendation-results__header">
          <h1 id="recommendation-results-title">
            {results ? `${results.length} fasilitas cocok untukmu` : 'Rekomendasi fasilitas'}
          </h1>
          <p>Kapasitas mencukupi dan masih kosong pada jadwal terpilih.</p>
        </header>

        {isLoading && <LoadingState label="Mencari fasilitas yang tersedia..." />}
        {!isLoading && error && <ErrorState message={error} onRetry={retryRecommendations} />}
        {!isLoading && !error && results?.length === 0 && (
          <EmptyState
            title="Belum ada fasilitas yang cocok"
            description="Coba ubah jumlah peserta, waktu, lokasi, atau preferensi fasilitas pendukung."
            action={
              <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
                Ubah kriteria
              </Button>
            }
          />
        )}
        {!isLoading && !error && results && results.length > 0 && (
          <div className="recommendation-results__list">
            {results.map((facility, index) => (
              <RecommendationCard
                key={facility.id}
                facility={facility}
                index={index}
                criteria={appliedCriteria}
              />
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        title="Ubah kriteria rekomendasi"
        className="recommendation-dialog"
      >
        <form className="recommendation-form" onSubmit={submitCriteria}>
          <Input
            label="Jumlah peserta"
            type="number"
            min="1"
            max="100000"
            required
            value={criteria.participants}
            onChange={(event) => setCriteria((current) => ({ ...current, participants: event.target.value }))}
          />
          <div className="recommendation-form__dates">
            <Input
              label="Tanggal mulai"
              type="date"
              required
              value={criteria.start_date}
              onChange={(event) => setCriteria((current) => ({ ...current, start_date: event.target.value }))}
            />
            <Input
              label="Tanggal selesai"
              type="date"
              min={criteria.start_date}
              max={criteria.start_date ? addCalendarDays(criteria.start_date, 7) : undefined}
              required
              value={criteria.end_date}
              onChange={(event) => setCriteria((current) => ({ ...current, end_date: event.target.value }))}
              helperText="Maksimal peminjaman 7 hari"
            />
          </div>
          <div className="recommendation-form__time">
            <Input
              label="Jam mulai"
              type="time"
              step="900"
              required
              value={criteria.starts_at}
              onChange={(event) => setCriteria((current) => ({ ...current, starts_at: event.target.value }))}
            />
            <Input
              label="Jam selesai"
              type="time"
              required
              value={criteria.ends_at}
              onChange={(event) => setCriteria((current) => ({ ...current, ends_at: event.target.value }))}
            />
          </div>
          <Select
            label="Preferensi lokasi"
            value={criteria.location_id}
            onChange={(event) => setCriteria((current) => ({ ...current, location_id: event.target.value }))}
          >
            <option value="">Semua lokasi</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.building ?? location.name}
              </option>
            ))}
          </Select>
          {filterOptionsError && <p className="recommendation-form__error" role="status">{filterOptionsError}</p>}
          {amenities.length > 0 && (
            <fieldset className="recommendation-form__amenities">
              <legend>Prioritaskan fasilitas pendukung</legend>
              <div>
                {amenities.map((amenity) => (
                  <label key={amenity.id}>
                    <input
                      type="checkbox"
                      checked={criteria.amenity_ids.includes(amenity.id)}
                      onChange={() => toggleAmenity(amenity.id)}
                    />
                    <span>{amenity.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {criteriaError && <p className="recommendation-form__error" role="alert">{criteriaError}</p>}
          <div className="recommendation-form__actions">
            <Button type="submit">Tampilkan rekomendasi</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
