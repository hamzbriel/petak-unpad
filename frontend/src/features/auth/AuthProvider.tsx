import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, fetchCurrentUser, logoutUser } from '../../lib/api';
import { AuthContext, type AuthStatus } from './authContext';

function getFailedRequestStatus(error: unknown): AuthStatus {
  return error instanceof ApiError && error.status === 401 ? 'anonymous' : 'error';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Awaited<ReturnType<typeof fetchCurrentUser>> | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const refresh = useCallback(async () => {
    setStatus('loading');

    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);
      setStatus(getFailedRequestStatus(error));
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        throw error;
      }
    }

    setUser(null);
    setStatus('anonymous');
  }, []);

  useEffect(() => {
    let active = true;
    const handleSessionExpired = () => {
      setUser(null);
      setStatus('anonymous');
    };

    window.addEventListener('petak:session-expired', handleSessionExpired);
    fetchCurrentUser().then(
      (currentUser) => {
        if (active) {
          setUser(currentUser);
          setStatus('authenticated');
        }
      },
      (error: unknown) => {
        if (active) {
          setUser(null);
          setStatus(getFailedRequestStatus(error));
        }
      },
    );

    return () => {
      active = false;
      window.removeEventListener('petak:session-expired', handleSessionExpired);
    };
  }, []);

  const value = useMemo(
    () => ({ user, status, refresh, logout }),
    [user, status, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
