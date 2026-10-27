import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import historyIcon from '../assets/icons/history.svg';
import homeIcon from '../assets/icons/home.svg';
import profileIcon from '../assets/icons/profile.svg';
import searchIcon from '../assets/icons/search.svg';
import unpadLogo from '../assets/images/logo-unpad.png';
import { ActionLink } from './ui';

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

  return (
    <nav
      className={`primary-navigation primary-navigation--${orientation}`}
      aria-label="Navigasi utama"
    >
      {navigationItems.map((item) => (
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
      <span className="brand__wordmark">PetaK</span>
      <img src={unpadLogo} alt="" aria-hidden="true" />
      <span className="brand__university">Unpad</span>
    </Link>
  );
}

function ShellHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Brand />
        <div className="app-header__navigation">
          <Navigation orientation="horizontal" />
        </div>
        <ActionLink href="/login" variant="outline" className="app-header__login">
          Masuk
        </ActionLink>
      </div>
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
