import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import auditoriumImage from '../assets/figma/auditorium-bale-santika.png';
import calendarIcon from '../assets/icons/calendar.svg';
import documentIcon from '../assets/icons/document.svg';
import mapIcon from '../assets/icons/map.svg';
import searchIcon from '../assets/icons/search.svg';
import { ActionLink, Card, EmptyState, ErrorState, LoadingState, StatusIndicator } from '../components/ui';
import { useAuth } from '../features/auth/authContext';
import { fetchHealth } from '../lib/api';
import type { HealthResponse } from '../types/api';

const shortcuts = [
  { title: 'Peta Fasilitas', href: '/app/map', icon: mapIcon },
  { title: 'Kalender Kegiatan', href: '/app/calendar', icon: calendarIcon },
  { title: 'Peminjaman Fasilitas', href: '/app/bookings/new', icon: documentIcon },
];

export function HomePage() {
  const { status } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const isAuthenticated = status === 'authenticated';
  const facilityHref = isAuthenticated ? '/app/facilities' : '/login';
  const facilityActionLabel = isAuthenticated ? 'Cari fasilitas kampus' : 'Masuk untuk mencari fasilitas kampus';
  const exploreHref = isAuthenticated ? '/app/facilities' : '/login';
  const exploreLabel = isAuthenticated ? 'Jelajahi fasilitas' : 'Masuk untuk menjelajah';
  const heroLabel = isAuthenticated ? 'Lihat fasilitas kampus' : 'Masuk untuk melihat fasilitas';
  const eventsLabel = isAuthenticated ? 'Lihat informasi kegiatan' : 'Masuk untuk melihat informasi';

  const acceptHealth = useCallback((result: HealthResponse) => {
    setHealth(result);
    setHealthError(false);
    setIsLoading(false);
  }, []);

  const rejectHealth = useCallback(() => {
    setHealth(null);
    setHealthError(true);
    setIsLoading(false);
  }, []);

  const checkHealth = useCallback(
    () => fetchHealth().then(acceptHealth, rejectHealth),
    [acceptHealth, rejectHealth],
  );

  const retryHealth = () => {
    setIsLoading(true);
    setHealthError(false);
    void checkHealth();
  };

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <div className="home-page">
      <div className="home-search-band">
        <Link className="home-search-link" to={facilityHref}>
          <img src={searchIcon} alt="" aria-hidden="true" />
          <span>{facilityActionLabel}</span>
        </Link>
      </div>
      <section className="home-intro" aria-labelledby="home-title">
        <div>
          <p className="eyebrow">Universitas Padjadjaran</p>
          <h1 id="home-title">PetaK Unpad</h1>
          <p className="home-intro__description">
            Informasi dan pengelolaan peminjaman fasilitas kampus yang mudah,
            cepat, dan transparan.
          </p>
        </div>
        <div className="home-intro__actions">
          <ActionLink href={exploreHref}>
            {exploreLabel}
          </ActionLink>
          {isLoading ? (
            <LoadingState label="Memeriksa koneksi layanan..." />
          ) : healthError ? (
            <ErrorState message="Backend belum terhubung." onRetry={retryHealth} />
          ) : (
            <StatusIndicator tone="success" label={`Backend: ${health?.status ?? 'aktif'}`} />
          )}
        </div>
      </section>

      <Link className="home-hero" to={facilityHref}>
        <img
          className="home-hero__image"
          src={auditoriumImage}
          alt="Interior auditorium di lingkungan Universitas Padjadjaran"
        />
        <span className="home-hero__scrim" aria-hidden="true" />
        <span className="home-hero__content">
          <span className="home-hero__title">Temukan ruang yang tepat untuk kegiatanmu</span>
          <span className="home-hero__link">{heroLabel}</span>
        </span>
      </Link>

      <section className="home-section" aria-labelledby="shortcuts-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Mulai dari sini</p>
            <h2 id="shortcuts-heading">Jelajahi PetaK</h2>
          </div>
        </div>
        <div className="shortcut-grid">
          {shortcuts.map((shortcut) => (
            <Link className="shortcut-card" key={shortcut.href} to={shortcut.href}>
              <span className="shortcut-card__title">{shortcut.title}</span>
              <img src={shortcut.icon} alt="" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="events-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Informasi kampus</p>
            <h2 id="events-heading">Kegiatan Terdekat</h2>
          </div>
        </div>
        <Card className="home-empty-card">
          <EmptyState
            title="Belum ada kegiatan untuk ditampilkan"
            description="Informasi kegiatan akan muncul setelah layanan katalog terhubung. Tidak ada data contoh yang ditampilkan."
            action={
              <ActionLink href={isAuthenticated ? '/app/calendar' : '/login'} variant="outline">
                {eventsLabel}
              </ActionLink>
            }
          />
        </Card>
      </section>
    </div>
  );
}
