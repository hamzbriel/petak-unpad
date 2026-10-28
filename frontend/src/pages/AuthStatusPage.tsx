import { Link, useSearchParams } from 'react-router-dom';
import { ActionLink, Card } from '../components/ui';

const loginErrors: Record<string, string> = {
  account_not_eligible: 'Akun Google tidak memenuhi ketentuan akses PetaK.',
  google_cancelled: 'Proses masuk Google dibatalkan.',
  google_unavailable: 'Layanan masuk Google sedang tidak tersedia. Silakan coba lagi nanti.',
};

export function AuthErrorPage() {
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason') ?? '';
  const message = loginErrors[reason] ?? 'Proses masuk tidak berhasil. Silakan coba lagi.';

  return (
    <main className="auth-status-page">
      <Card className="auth-status-card">
        <p className="eyebrow">Autentikasi PetaK</p>
        <h1>Belum dapat masuk</h1>
        <p role="alert">{message}</p>
        <ActionLink href="/login">Coba masuk lagi</ActionLink>
      </Card>
    </main>
  );
}

export function ForbiddenPage() {
  return (
    <main className="placeholder-page">
      <Card className="placeholder-card">
        <p className="eyebrow">Akses terbatas</p>
        <h1>Anda tidak memiliki izin</h1>
        <p>Halaman ini hanya tersedia untuk administrator Sarpras yang berwenang.</p>
        <Link className="button button--outline" to="/app">Kembali ke PetaK</Link>
      </Card>
    </main>
  );
}
