import { demoRole } from '../features/demo/session';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Card, EmptyState, ErrorState, LoadingState } from '../components/ui';
import { fetchFacility, resolveBackendAssetUrl } from '../lib/api';
import type { Facility } from '../types/api';

export function FacilityDetailPage() {
  const { facilityId } = useParams();
  const [facility, setFacility] = useState<Facility | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof facilityId !== 'string' || facilityId.length === 0) {
      return;
    }

    const currentFacilityId = facilityId;

    async function loadFacility() {
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchFacility(currentFacilityId);
        setFacility(result.data);
      } catch {
        setError('Detail fasilitas tidak dapat dimuat.');
      } finally {
        setIsLoading(false);
      }
    }

    void loadFacility();
  }, [facilityId]);

  if (typeof facilityId !== 'string' || facilityId.length === 0) {
    return <ErrorState message="ID fasilitas tidak valid." onRetry={() => window.location.reload()} />;
  }

  if (isLoading) {
    return <LoadingState label="Memuat detail fasilitas..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  if (!facility) {
    return (
      <Card>
        <EmptyState title="Fasilitas tidak ditemukan" description="Data yang diminta tidak tersedia pada katalog saat ini." />
      </Card>
    );
  }

  const imagePath = facility.images[0]?.path || (demoRole ? '' : '/images/facilities/auditorium-bale-santika.png');
  const heroImage = resolveBackendAssetUrl(imagePath);

  return (
    <div className="facility-detail">
      <Link className="facility-detail__back" to="/app/facilities">
        ← Kembali ke katalog
      </Link>

      {imagePath && <div className="facility-detail__hero">
        <img src={heroImage} alt={facility.name} />
      </div>}

      <div className="facility-detail__content">
        <section className="facility-detail__main">
          <div className="facility-detail__title-row">
            <div>
              <p className="eyebrow">{facility.kind}</p>
              <h1>{facility.name}</h1>
            </div>
            <Badge>{facility.status}</Badge>
          </div>

          <p className="facility-detail__description">{facility.description ?? 'Tidak ada deskripsi.'}</p>

          <div className="facility-detail__stats">
            <div>
              <span className="facility-detail__value">{facility.capacity}</span>
              <span className="facility-detail__label">Kapasitas orang</span>
            </div>
            <div>
              <span className="facility-detail__value">{facility.condition}</span>
              <span className="facility-detail__label">Kondisi</span>
            </div>
            <div>
              <span className="facility-detail__value">{facility.opens_at ?? '07:00'} - {facility.closes_at ?? '22:00'}</span>
              <span className="facility-detail__label">Jam operasional</span>
            </div>
          </div>

          <div className="facility-detail__panel">
            <h2>Fasilitas utama</h2>
            <div className="facility-detail__amenities">
              {facility.amenities.map((amenity) => (
                <Badge key={amenity.id}>{amenity.label}</Badge>
              ))}
            </div>
          </div>

          <div className="facility-detail__panel">
            <h2>Lokasi</h2>
            <p>{facility.location?.address ?? facility.location?.building ?? 'Alamat lokasi belum tersedia.'}</p>
          </div>
        </section>

        <aside className="facility-detail__sidebar">
          <Card className="facility-detail__summary">
            <h2>Ringkasan</h2>
            <dl>
              <div>
                <dt>Lokasi</dt>
                <dd>{facility.location?.name ?? 'Belum ada lokasi'}</dd>
              </div>
              <div>
                <dt>Jenis</dt>
                <dd>{facility.kind}</dd>
              </div>
              <div>
                <dt>Ketersediaan</dt>
                <dd>{facility.bookable ? 'Tersedia untuk peminjaman' : 'Tidak tersedia untuk peminjaman'}</dd>
              </div>
            </dl>
            <Link
              className="button button--primary"
              to={`/app/calendar?facility_id=${encodeURIComponent(facility.id)}`}
            >
              Lihat kalender dan ajukan
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
