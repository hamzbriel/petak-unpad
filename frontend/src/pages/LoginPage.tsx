import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, ErrorState } from '../components/ui';
import { getGoogleLoginUrl } from '../lib/api';
import unpadLogo from '../assets/figma/auth-unpad-logo.png';
import unpadWordmark from '../assets/figma/auth-unpad-mask.png';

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

export function LoginPage() {
  const location = useLocation();
  const returnTo = getReturnPath(location.state);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="auth-page">
      <div className="auth-frame">
        <header className="auth-hero">
          <div className="auth-brand" aria-label="PetaK Unpad">
            <span className="auth-brand__wordmark">PetaK</span>
            <img src={unpadLogo} alt="" aria-hidden="true" />
            <img className="auth-brand__university" src={unpadWordmark} alt="" aria-hidden="true" />
          </div>
          <p>Pusat informasi dan peminjaman fasilitas Universitas Padjadjaran.</p>
        </header>

        <main className="auth-content">
          <div className="auth-heading">
            <h1>Masuk</h1>
            <p>Gunakan akun civitas akademika Unpad.</p>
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
            Masuk dengan Google
          </Button>

          <div className="auth-notice" role="note">
            Hanya email Google terverifikasi dengan domain tepat <strong>@mail.unpad.ac.id</strong> yang dapat masuk.
          </div>
        </main>
      </div>
    </div>
  );
}
