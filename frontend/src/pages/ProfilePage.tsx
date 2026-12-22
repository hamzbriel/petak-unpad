import { demoRole } from '../features/demo/session';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, ErrorState, LoadingState } from '../components/ui';
import { useAuth } from '../features/auth/authContext';
import historyIcon from '../assets/icons/history.svg';
import notificationIcon from '../assets/icons/notifications.svg';
import '../features/profile/profile.css';

function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? '')
    .join('');

  return initials || 'P';
}

export function ProfilePage() {
  const { user, status, refresh } = useAuth();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  if (!user) {
    if (status === 'loading') {
      return <LoadingState label="Memuat informasi profil..." />;
    }

    return (
      <ErrorState
        message="Informasi profil tidak dapat dimuat. Periksa sesi Anda lalu coba lagi."
        onRetry={() => void refresh()}
      />
    );
  }

  const avatarUrl = user.avatar_url;
  const roleLabel = user.role === 'SARPRAS_ADMIN' ? 'Admin Sarpras' : 'Pengguna';

  return (
    <div className="profile-page">
      <header className="profile-page__header">
        <p className="eyebrow">Ruang pribadi</p>
        <h1>Profil</h1>
        <p>Informasi akun yang digunakan untuk mengakses layanan PetaK.</p>
      </header>

      <section className="profile-hero" aria-labelledby="profile-hero-name">
        <div className="profile-hero__identity">
          <div className="profile-avatar" aria-hidden="true">
            {avatarUrl && failedAvatarUrl !== avatarUrl ? (
              <img src={avatarUrl} alt="" onError={() => setFailedAvatarUrl(avatarUrl)} />
            ) : (
              <span>{getInitials(user.display_name)}</span>
            )}
          </div>
          <div className="profile-hero__identity-copy">
            <p className="profile-hero__eyebrow">Akun PetaK</p>
            <h2 id="profile-hero-name">{user.display_name}</h2>
            <p>{roleLabel}</p>
          </div>
        </div>
        <div className="profile-hero__connection">
          <span className="profile-connection-dot" aria-hidden="true" />
          <span>{demoRole ? 'Simulasi lokal' : 'Akun terhubung'}</span>
          <span className="profile-hero__connection-source">{demoRole ? 'Akun contoh' : 'Google Unpad'}</span>
        </div>
      </section>

      <div className="profile-layout">
        <Card className="profile-card">
          <div className="profile-section-heading">
            <div>
              <p className="eyebrow">Identitas</p>
              <h2>Informasi akun</h2>
            </div>
            <Badge>Hanya baca</Badge>
          </div>

          <dl className="profile-details">
            <div>
              <dt>Nama</dt>
              <dd>{user.display_name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd className="profile-details__email">
                <span>{user.email}</span>
                <Badge>Email utama</Badge>
              </dd>
            </div>
            <div>
              <dt>Jenis akses</dt>
              <dd>{roleLabel}</dd>
            </div>
          </dl>

          {!demoRole && <div className="profile-info-note">
            <strong>Data tersinkron dari Google Unpad</strong>
            <p>Nama dan email mengikuti akun Google Anda. Pengubahan profil belum tersedia di PetaK.</p>
          </div>}
        </Card>

        <div className="profile-aside">
          <Card className="profile-shortcuts">
            <div className="profile-section-heading">
              <div>
                <p className="eyebrow">Layanan PetaK</p>
                <h2>Akses cepat</h2>
              </div>
            </div>
            <nav className="profile-shortcuts__list" aria-label="Akses cepat profil">
              <Link className="profile-shortcut" to="/app/bookings">
                <img className="profile-shortcut__icon" src={historyIcon} alt="" aria-hidden="true" />
                <span className="profile-shortcut__copy">
                  <strong>Riwayat peminjaman</strong>
                  <small>Lihat status dan detail pengajuan Anda</small>
                </span>
                <span className="profile-shortcut__arrow" aria-hidden="true">→</span>
              </Link>
              <Link className="profile-shortcut" to="/app/notifications">
                <img className="profile-shortcut__icon" src={notificationIcon} alt="" aria-hidden="true" />
                <span className="profile-shortcut__copy">
                  <strong>Notifikasi</strong>
                  <small>Lihat pembaruan terkait akun Anda</small>
                </span>
                <span className="profile-shortcut__arrow" aria-hidden="true">→</span>
              </Link>
            </nav>
          </Card>

          <Card className="profile-security">
            <p className="eyebrow">Keamanan</p>
            <h2>Akun dikelola dengan aman</h2>
            <p>{demoRole ? 'Data simulasi dihapus saat Anda keluar dari demo.' : <>Anda masuk menggunakan Google Unpad. Gunakan tombol <strong>Keluar</strong> di bagian atas halaman untuk mengakhiri sesi.</>}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
