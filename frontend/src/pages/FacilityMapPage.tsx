import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, EmptyState, ErrorState, LoadingState } from '../components/ui';
import { fetchFacilities } from '../lib/api';
import type { Facility } from '../types/api';

export function FacilityMapPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadFacilities() {
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchFacilities();
        setFacilities(result.data);
      } catch {
        setError('Peta fasilitas tidak dapat dimuat.');
      } finally {
        setIsLoading(false);
      }
    }

    void loadFacilities();
  }, []);

  if (isLoading) {
    return <LoadingState label="Memuat peta fasilitas..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  const facilityWithCoordinates = facilities.filter((facility) => {
    const latitude = facility.location?.latitude;
    const longitude = facility.location?.longitude;

    return latitude !== null && latitude !== undefined && longitude !== null && longitude !== undefined;
  });

  return (
    <div className="facility-map-page">
      <header className="facility-page__header">
        <div>
          <p className="eyebrow">Peta kampus</p>
          <h1>Lokasi fasilitas</h1>
        </div>
      </header>

      <div className="facility-map-page__layout">
        <Card className="facility-map__panel">
          <div className="campus-map" aria-label="Peta area kampus">
            <div className="campus-map__zone campus-map__zone--a" />
            <div className="campus-map__zone campus-map__zone--b" />
            <div className="campus-map__zone campus-map__zone--c" />
            <div className="campus-map__zone campus-map__zone--d" />

            {facilityWithCoordinates.length > 0 ? (
              facilityWithCoordinates.map((facility) => (
                <Link
                  key={facility.id}
                  className="campus-map__marker"
                  to={`/app/facilities/${facility.id}`}
                  style={{
                    left: `${((facility.location?.longitude ?? 1) * 10 + 40) % 80}%`,
                    top: `${((facility.location?.latitude ?? 1) * 10 + 20) % 70}%`,
                  }}
                  title={facility.name}
                >
                  {facility.name}
                </Link>
              ))
            ) : (
              <div className="campus-map__empty">
                Koordinat fasilitas belum divalidasi untuk map interaktif. Daftar lokasi ditampilkan di samping.
              </div>
            )}
          </div>
        </Card>

        <div className="facility-map__list">
          {facilities.length === 0 ? (
            <Card>
              <EmptyState
                title="Belum ada lokasi yang tersedia"
                description="Data fasilitas belum tersedia untuk dipetakan."
              />
            </Card>
          ) : (
            facilities.map((facility) => (
              <Card key={facility.id} className="facility-map__item">
                <div>
                  <h2>{facility.name}</h2>
                  <p>{facility.location?.name ?? 'Lokasi belum terverifikasi'}</p>
                </div>
                <Link to={`/app/facilities/${facility.id}`}>Lihat detail</Link>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
