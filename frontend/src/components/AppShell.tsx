import { demoRole, enterDemo } from '../features/demo/session';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useState } from 'react';
import historyIcon from '../assets/icons/history.svg';
import homeIcon from '../assets/icons/home.svg';
import notificationIcon from '../assets/icons/notifications.svg';
import profileIcon from '../assets/icons/profile.svg';
import searchIcon from '../assets/icons/search.svg';
import { BrandLogo } from './BrandLogo';
import { ActionLink, Button } from './ui';
import { useAuth } from '../features/auth/authContext';

const navigationItems = [
  { label: 'Beranda', to: '/app', icon: homeIcon },
  { label: 'Pencarian', to: '/app/facilities', icon: searchIcon },
  { label: 'Riwayat', to: '/app/bookings', icon: historyIcon },
  { label: 'Profil', to: '/app/profile', icon: profileIcon },
];

type NavigationProps = {
  orientation: 'horizontal' | 'vertical';
};

function Navigation({ orientation }: NavigationProps) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const items = user?.role === 'SARPRAS_ADMIN'
    ? [...navigationItems, { label: 'Admin', to: '/admin', icon: profileIcon }]
    : navigationItems;

  return (
    <nav
      className={`primary-navigation primary-navigation--${orientation}`}
      aria-label="Navigasi utama"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/app'}
          className={(navState: { isActive: boolean }) =>
            `navigation-link${navState.isActive || (item.to === '/app' && pathname === '/') ? ' navigation-link--active' : ''}`
          }
        >
          <img src={item.icon} alt="" aria-hidden="true" />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link className="brand" to="/app" aria-label="PetaK Unpad, beranda">
      <BrandLogo className="brand__logo" alt="" />
    </Link>
  );
}

function ShellHeader() {
  const { user, status, logout } = useAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Brand />
        <div className="app-header__navigation">
          <Navigation orientation="horizontal" />
        </div>
        {user ? (
          <div className="app-header__account">
            <Link className="app-header__notifications" to="/app/notifications" aria-label="Notifikasi" title="Notifikasi">
              <img src={notificationIcon} alt="" aria-hidden="true" />
            </Link>
            <span className="app-header__account-name">{user.display_name}</span>
            <Button
              variant="outline"
              className="app-header__login"
              onClick={() => {
                setLogoutError(null);
                void logout().catch(() => setLogoutError('Tidak dapat keluar. Periksa koneksi lalu coba lagi.'));
              }}
            >
              {demoRole ? 'Keluar demo' : 'Keluar'}
            </Button>
          </div>
        ) : status === 'anonymous' || status === 'error' ? (
          <ActionLink href="/login" variant="outline" className="app-header__login">
            Masuk
          </ActionLink>
        ) : (
          <span className="app-header__login-loading" aria-live="polite">
            Memeriksa sesi
          </span>
        )}
        {logoutError && <span className="app-header__logout-error" role="alert">{logoutError}</span>}
      </div>
      {demoRole && (
        <div className="demo-bar">
          <strong>Demo {demoRole === 'USER' ? 'Pengguna' : 'Admin'}</strong>
          <span>Simulasi lokal. Gunakan data fiktif.</span>
          <button type="button" onClick={() => enterDemo(demoRole === 'USER' ? 'SARPRAS_ADMIN' : 'USER')}>
            {demoRole === 'USER' ? 'Beralih ke Admin' : 'Beralih ke Pengguna'}
          </button>
        </div>
      )}
    </header>
  );
}

export function AppShell() {
  return (
    <div className="app-shell">
      <ShellHeader />
      <div className="app-shell__body">
        <aside className="app-sidebar" aria-label="Navigasi desktop">
          <Navigation orientation="vertical" />
        </aside>
        <main className="app-main" id="main-content">
          <Outlet />
        </main>
      </div>
      <div className="mobile-navigation">
        <Navigation orientation="horizontal" />
      </div>
    </div>
  );
}
