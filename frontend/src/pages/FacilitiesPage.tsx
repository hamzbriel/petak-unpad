import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, EmptyState, ErrorState, LoadingState, SearchBar, Select } from '../components/ui';
import { fetchFacilities, fetchLocations, resolveBackendAssetUrl } from '../lib/api';
import type { Facility, FacilityLocation } from '../types/api';

export function FacilitiesPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [locations, setLocations] = useState<FacilityLocation[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const visibleFacilities = useMemo(() => {
    if (!searchQuery.trim()) {
      return facilities;
    }

    const query = searchQuery.toLowerCase();
    return facilities.filter((facility) => {
      return (
        facility.name.toLowerCase().includes(query) ||
        facility.description?.toLowerCase().includes(query) ||
        facility.kind.toLowerCase().includes(query)
      );
    });
  }, [facilities, searchQuery]);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setError(null);

      try {
        const [facilityResult, locationsResult] = await Promise.all([
          fetchFacilities({
            search: searchQuery.trim() || undefined,
            location_id: selectedLocation === 'all' ? undefined : selectedLocation,
          }),
          fetchLocations(),
        ]);

        setFacilities(facilityResult.data);
        setLocations(locationsResult.data);
      } catch {
        setError('Tidak dapat memuat katalog fasilitas. Silakan coba lagi.');
      } finally {
        setIsLoading(false);
      }
    }

    void loadData();
  }, [searchQuery, selectedLocation]);

  const featuredImage = (facility: Facility) => {
    const imagePath = facility.images[0]?.path || '/images/facilities/auditorium-bale-santika.png';
    return resolveBackendAssetUrl(imagePath);
  };

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  return (
    <div className="facility-page">
      <header className="facility-page__header">
        <div>
          <p className="eyebrow">Katalog fasilitas</p>
          <h1>Temukan Fasilitas Kampus</h1>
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

      {isLoading ? (
        <LoadingState label="Memuat katalog fasilitas..." />
      ) : visibleFacilities.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada fasilitas yang sesuai"
            description="Coba ubah kata kunci atau filter lokasi untuk menemukan ruang lain."
          />
        </Card>
      ) : (
        <div className="facility-grid">
          {visibleFacilities.map((facility) => (
            <article key={facility.id} className="facility-card">
              <Link className="facility-card__image-link" to={`/app/facilities/${facility.id}`}>
                <img src={featuredImage(facility)} alt={facility.name} />
              </Link>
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
          ))}
        </div>
      )}
    </div>
  );
}
