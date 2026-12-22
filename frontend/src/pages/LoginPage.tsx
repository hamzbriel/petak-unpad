import { demoRole, enterDemo, type DemoRole } from '../features/demo/session';
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button, ErrorState } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';
import { getGoogleLoginUrl } from '../lib/api';
import googleIcon from '../assets/icons/google.svg';

function getReturnPath(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'returnTo' in state &&
    typeof state.returnTo === 'string' &&
    /^\/(app|admin)(\/|$)/.test(state.returnTo) &&
    !state.returnTo.includes('\\')
  ) {
    return state.returnTo;
  }

  return '/app';
}

function loginMessage(returnTo: string) {
  switch (returnTo.split(/[?#]/)[0]) {
    case '/app/bookings':
      return 'Masuk dengan akun Unpad untuk melihat riwayat peminjamanmu.';
    case '/app/profile':
      return 'Masuk dengan akun Unpad untuk melihat profilmu.';
    case '/app/bookings/new':
      return 'Masuk dengan akun Unpad untuk melanjutkan pengajuan peminjaman.';
    default:
      return 'Gunakan akun Unpad untuk mengakses fitur pribadi.';
  }
}

export function LoginPage() {
  const location = useLocation();
  const returnTo = getReturnPath(location.state);
  const [error, setError] = useState<string | null>(null);

  if (demoRole) return <Navigate replace to={demoRole === 'USER' ? '/app' : '/admin'} />;

  function start(role: DemoRole) {
    try {
      enterDemo(role);
    } catch {
      setError('Aktifkan penyimpanan sesi di browser untuk mencoba demo.');
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-frame">
        <header className="auth-hero">
          <BrandLogo className="auth-brand" alt="PetaK Unpad" />
          <div className="auth-hero__copy">
            <p className="auth-hero__eyebrow">Portal fasilitas kampus</p>
            <p>Pusat informasi dan peminjaman fasilitas Universitas Padjadjaran.</p>
          </div>
          {/* <ul className="auth-benefits" aria-label="Fitur PetaK">
            <li>Temukan ruang yang sesuai</li>
            <li>Ajukan peminjaman dengan mudah</li>
            <li>Pantau status pengajuanmu</li>
          </ul> */}
        </header>

        <main className="auth-content">
          <div className="auth-heading">
            <p className="auth-content__eyebrow">Selamat datang</p>
            <h1>Masuk ke PetaK</h1>
            <p>{loginMessage(returnTo)}</p>
          </div>

          {error && <ErrorState message={error} onRetry={() => setError(null)} />}

          <Button
            className="auth-google-button"
            variant="outline"
            onClick={() => {
              setError(null);
              window.location.assign(getGoogleLoginUrl(returnTo));
            }}
          >
            <img className="auth-google-button__icon" src={googleIcon} alt="" aria-hidden="true" />
            Masuk dengan Google
          </Button>

          <div className="auth-notice" role="note">
            Hanya email Google terverifikasi dengan domain tepat <strong>@mail.unpad.ac.id</strong> yang dapat masuk.
          </div>
          <section className="demo-access" aria-labelledby="demo-title">
            <h2 id="demo-title">Coba tanpa akun Unpad</h2>
            <p>Simulasikan peminjaman dan persetujuan dengan data contoh. Data demo terhapus saat keluar.</p>
            <div>
              <Button onClick={() => start('USER')}>Demo Pengguna</Button>
              <Button variant="outline" onClick={() => start('SARPRAS_ADMIN')}>Demo Admin</Button>
            </div>
          </section>
          <Link className="demo-browse" to="/app/facilities">Jelajahi fasilitas tanpa masuk</Link>
        </main>
      </div>
    </div>
  );
}
