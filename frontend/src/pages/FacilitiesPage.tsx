import { demoRole } from '../features/demo/session';
import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ActionLink, Badge, Card, EmptyState, ErrorState, LoadingState, SearchBar, Select } from '../components/ui';
import { fetchFaculties, fetchFacilities, fetchLocations, resolveBackendAssetUrl } from '../lib/api';
import type { Facility, Faculty, FacilityLocation } from '../types/api';
import auditoriumImage from '../assets/figma/auditorium-bale-santika.png';
import unpadLogo from '../assets/images/logo-unpad.png';

function FacultyCard({ faculty, onSelect }: { faculty: Faculty; onSelect: () => void }) {
  const facilitiesCount = faculty.facilities_count ?? 0;

  return (
    <button
      className={`faculty-card${faculty.code === 'UMUM' ? ' faculty-card--general' : ''}`}
      type="button"
      onClick={onSelect}
      style={{
        '--faculty-color': faculty.color,
        '--faculty-secondary-color': faculty.secondary_color,
      } as CSSProperties}
    >
      <span className="faculty-card__accent" aria-hidden="true" />
      {faculty.code === 'UMUM' && <img className="faculty-card__logo" src={unpadLogo} alt="" aria-hidden="true" />}
      <span className="faculty-card__content">
        <span className="faculty-card__name">{faculty.name}</span>
        <span className="faculty-card__count">{facilitiesCount} fasilitas</span>
      </span>
      <span className="faculty-card__corner" aria-hidden="true" />
    </button>
  );
}

function FacilityCard({ facility }: { facility: Facility }) {
  const imagePath = facility.images[0]?.path || (demoRole ? '' : '/images/facilities/auditorium-bale-santika.png');

  return (
    <article className="facility-card">
      {imagePath && <Link className="facility-card__image-link" to={`/app/facilities/${facility.id}`}>
        <img src={resolveBackendAssetUrl(imagePath)} alt={facility.name} />
      </Link>}
      <div className="facility-card__body">
        <div className="facility-card__meta">
          <Badge>{facility.kind}</Badge>
          <span className="facility-card__status">{facility.status}</span>
        </div>
        <h2>
          <Link to={`/app/facilities/${facility.id}`}>{facility.name}</Link>
        </h2>
        <p className="facility-card__location">
          {facility.location?.building ?? facility.location?.name ?? 'Lokasi belum terdaftar'}
        </p>
        <p className="facility-card__description">{facility.description ?? 'Tidak ada deskripsi.'}</p>
        <div className="facility-card__stats">
          <span>Kapasitas {facility.capacity} orang</span>
          <span>{facility.condition}</span>
        </div>
        <div className="facility-card__amenities">
          {facility.amenities.slice(0, 3).map((amenity) => (
            <Badge key={amenity.id} className="badge--small">
              {amenity.label}
            </Badge>
          ))}
        </div>
      </div>
    </article>
  );
}

export function FacilitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedFacultyId = searchParams.get('faculty_id');
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [locations, setLocations] = useState<FacilityLocation[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedFaculty = faculties.find((faculty) => faculty.id === selectedFacultyId) ?? null;

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      setIsLoading(true);
      setError(null);

      try {
        const facultyResult = await fetchFaculties();
        if (!active) {
          return;
        }

        setFaculties(facultyResult.data);

        const search = debouncedSearchQuery.trim();
        if (!selectedFacultyId && !search) {
          setFacilities([]);
          setLocations([]);
          return;
        }

        const [facilityResult, locationsResult] = await Promise.all([
          fetchFacilities({
            faculty_id: selectedFacultyId ?? undefined,
            location_id: selectedLocation === 'all' ? undefined : selectedLocation,
            search: search || undefined,
            per_page: 100,
          }),
          fetchLocations(),
        ]);

        if (active) {
          setFacilities(facilityResult.data);
          setLocations(locationsResult.data);
        }
      } catch {
        if (active) {
          setError('Tidak dapat memuat katalog fasilitas. Silakan coba lagi.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadCatalog();

    return () => {
      active = false;
    };
  }, [selectedFacultyId, selectedLocation, debouncedSearchQuery]);

  const hasSearchQuery = searchQuery.trim().length > 0;
  const isSearchPending = searchQuery.trim() !== debouncedSearchQuery;

  function showFaculty(facultyId: string) {
    setSearchParams({ faculty_id: facultyId });
    setSearchQuery('');
    setSelectedLocation('all');
  }

  function showFaculties() {
    setSearchParams({});
    setSearchQuery('');
    setSelectedLocation('all');
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  if (isLoading && faculties.length === 0) {
    return <LoadingState label="Memuat daftar fakultas..." />;
  }

  if (!selectedFaculty) {
    return (
      <div className="facility-page facility-page--faculty-index">
        <section className="facility-discovery-hero" aria-label="Pencarian fasilitas">
          <img src={auditoriumImage} alt="" aria-hidden="true" />
          <div className="facility-discovery-hero__scrim" aria-hidden="true" />
          <div className="facility-discovery-hero__search">
            <SearchBar
              label="Cari fasilitas atau lokasi"
              placeholder="Cari fasilitas atau lokasi"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>
        </section>

        {hasSearchQuery ? (
          <section className="faculty-selection" aria-labelledby="facility-search-results-title">
            <h2 id="facility-search-results-title">Hasil pencarian</h2>
            {isLoading || isSearchPending ? (
              <LoadingState label="Mencari fasilitas..." />
            ) : facilities.length === 0 ? (
              <Card>
                <EmptyState
                  title="Tidak ada fasilitas yang cocok"
                  description="Coba kata kunci lain, seperti nama fasilitas, jenis, atau lokasi."
                />
              </Card>
            ) : (
              <div className="facility-grid">
                {facilities.map((facility) => <FacilityCard key={facility.id} facility={facility} />)}
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="smart-recommendation" aria-labelledby="recommendation-title">
              <h1 id="recommendation-title">Rekomendasi Pintar</h1>
              <p>Temukan fasilitas yang sesuai kapasitas dan tersedia pada jadwal kegiatanmu.</p>
              <ActionLink href="/app/recommendations" className="smart-recommendation__action">
                Cari rekomendasi
              </ActionLink>
            </section>

            <section className="faculty-selection" aria-labelledby="faculty-selection-title">
              <h2 id="faculty-selection-title">Pilih Lokasi</h2>
              <div className="faculty-grid">
                {faculties.map((faculty) => (
                  <FacultyCard key={faculty.id} faculty={faculty} onSelect={() => showFaculty(faculty.id)} />
                ))}
              </div>
            </section>
          </>
        )}
        <div className="facility-page__mobile-spacer" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="facility-page">
      <header className="facility-page__header">
        <div>
          <Link className="facility-page__back" to="/app/facilities" onClick={(event) => {
            event.preventDefault();
            showFaculties();
          }}>
            ← Kembali ke daftar fakultas
          </Link>
          <p className="eyebrow">Fakultas {selectedFaculty.name}</p>
          <h1>Fasilitas {selectedFaculty.name}</h1>
        </div>
        <div className="facility-page__controls">
          <SearchBar
            label="Cari fasilitas"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Cari nama, tipe, atau deskripsi"
          />
          <Select
            label="Lokasi"
            value={selectedLocation}
            onChange={(event) => setSelectedLocation(event.target.value)}
          >
            <option value="all">Semua lokasi</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </Select>
        </div>
      </header>

      {isLoading || isSearchPending ? (
        <LoadingState label="Memuat fasilitas..." />
      ) : facilities.length === 0 ? (
        <Card>
          <EmptyState
            title={hasSearchQuery ? 'Tidak ada fasilitas yang cocok' : 'Belum ada fasilitas di fakultas ini'}
            description={hasSearchQuery
              ? 'Coba kata kunci lain, seperti nama fasilitas, jenis, atau lokasi.'
              : 'Fasilitas baru akan muncul setelah katalog fakultas ini tersedia.'}
          />
        </Card>
      ) : (
        <div className="facility-grid">
          {facilities.map((facility) => <FacilityCard key={facility.id} facility={facility} />)}
        </div>
      )}
    </div>
  );
}
