import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Card, EmptyState, ErrorState, LoadingState } from '../components/ui';
import { unpadJatinangorBoundary, unpadJatinangorBounds } from '../data/unpadJatinangorBoundary';
import { fetchFacilities } from '../lib/api';
import type { Facility } from '../types/api';

const facilityMarkerIcon = L.divIcon({
  className: 'facility-map-marker',
  html: '<span></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function hasFacilityCoordinates(
  facility: Facility,
): facility is Facility & {
  location: NonNullable<Facility['location']> & { latitude: number; longitude: number };
} {
  const latitude = facility.location?.latitude;
  const longitude = facility.location?.longitude;

  return typeof latitude === 'number'
    && Number.isFinite(latitude)
    && typeof longitude === 'number'
    && Number.isFinite(longitude);
}

export function FacilityMapPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadFacilities() {
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchFacilities({ per_page: 100 });
        setFacilities(result.data);
      } catch {
        setError('Peta fasilitas tidak dapat dimuat.');
      } finally {
        setIsLoading(false);
      }
    }

    void loadFacilities();
  }, []);

  const facilityWithCoordinates = useMemo(
    () => facilities.filter(hasFacilityCoordinates),
    [facilities],
  );
  const facilitiesWithoutCoordinates = facilities.length - facilityWithCoordinates.length;

  useEffect(() => {
    const container = mapContainerRef.current;
    if (isLoading || !container) {
      return;
    }

    const map = L.map(container, { scrollWheelZoom: true }).fitBounds(unpadJatinangorBounds);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    }).addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    L.polygon(unpadJatinangorBoundary, {
      color: '#087443',
      fillColor: '#16a765',
      fillOpacity: 0.16,
      weight: 3,
    })
      .bindPopup('Wilayah kampus Universitas Padjadjaran Jatinangor')
      .addTo(map);

    facilityWithCoordinates.forEach((facility) => {
      const marker = L.marker(
        [facility.location.latitude, facility.location.longitude],
        {
          alt: facility.name,
          icon: facilityMarkerIcon,
          title: facility.name,
        },
      );
      const popup = document.createElement('div');
      const name = document.createElement('strong');
      const location = document.createElement('p');
      const detailLink = document.createElement('a');

      name.textContent = facility.name;
      location.textContent = facility.location.name ?? 'Lokasi fasilitas';
      detailLink.href = `/app/facilities/${facility.id}`;
      detailLink.textContent = 'Lihat detail';
      detailLink.addEventListener('click', (event) => {
        event.preventDefault();
        navigate(detailLink.pathname);
      });

      popup.append(name, location, detailLink);
      marker.bindPopup(popup).addTo(map);
    });

    return () => {
      map.remove();
    };
  }, [facilityWithCoordinates, isLoading, navigate]);

  if (isLoading) {
    return <LoadingState label="Memuat peta fasilitas..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  return (
    <div className="facility-map-page">
      <header className="facility-page__header">
        <div>
          <p className="eyebrow">Peta kampus</p>
          <h1>Lokasi fasilitas</h1>
          <p>Jelajahi fasilitas di dalam wilayah kampus Universitas Padjadjaran, Jatinangor.</p>
        </div>
      </header>

      <div className="facility-map-page__layout">
        <Card className="facility-map__panel">
          <div
            ref={mapContainerRef}
            className="campus-map"
            role="application"
            aria-label="Peta interaktif wilayah kampus Universitas Padjadjaran Jatinangor"
          />
          <div className="facility-map__caption">
            <span className="facility-map__legend" aria-hidden="true" />
            <span>Area kampus Unpad Jatinangor</span>
            <span className="facility-map__attribution">
              Batas wilayah: <a href="https://www.openstreetmap.org/way/714615572" target="_blank" rel="noreferrer">OpenStreetMap</a>
            </span>
          </div>
        </Card>

        <div className="facility-map__list">
          {facilitiesWithoutCoordinates > 0 && (
            <div className="facility-map__notice" role="status">
              {facilityWithCoordinates.length === 0
                ? `Belum ada koordinat fasilitas yang tersedia. Batas kampus tetap ditampilkan; ${facilitiesWithoutCoordinates} fasilitas tercantum di bawah.`
                : `${facilitiesWithoutCoordinates} fasilitas belum memiliki koordinat, sehingga belum ditampilkan sebagai penanda peta.`}
            </div>
          )}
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
                <Link to={`/app/facilities/${facility.id}`} aria-label={`Lihat detail ${facility.name}`}>
                  Lihat detail
                </Link>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
