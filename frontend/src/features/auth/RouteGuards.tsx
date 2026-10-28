import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../components/ui';
import { useAuth } from './authContext';

export function RequireAuth() {
  const { status, refresh } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingState label="Memeriksa sesi masuk..." />;
  }

  if (status === 'error') {
    return <ErrorState message="Sesi tidak dapat diperiksa. Periksa koneksi lalu coba lagi." onRetry={() => void refresh()} />;
  }

  if (status === 'anonymous') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ returnTo: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  return <Outlet />;
}

export function RequireRole({ role }: { role: 'USER' | 'SARPRAS_ADMIN' }) {
  const { user, status } = useAuth();

  if (status === 'loading') {
    return <LoadingState label="Memeriksa hak akses..." />;
  }

  return user?.role === role ? <Outlet /> : <Navigate to="/forbidden" replace />;
}
