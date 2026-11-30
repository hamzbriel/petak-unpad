import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, ErrorState, LoadingState, StatusIndicator, Textarea } from '../components/ui';
import { PdfDocumentPreview } from '../components/PdfDocumentPreview';
import { ApiError, cancelBooking, downloadBookingDocument, fetchBooking, fetchBookings, previewBookingDocument } from '../lib/api';
import { formatJakartaDate, formatJakartaTime } from '../lib/jakartaTime';
import type { Booking, BookingStatus, BookingSummary } from '../types/api';
import '../features/bookings/bookings.css';

const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Menunggu verifikasi',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
  COMPLETED: 'Selesai',
};

function statusTone(status: BookingStatus): 'success' | 'warning' | 'error' | 'neutral' {
  if (status === 'APPROVED' || status === 'COMPLETED') {
    return 'success';
  }
  if (status === 'PENDING') {
    return 'warning';
  }
  if (status === 'REJECTED') {
    return 'error';
  }

  return 'neutral';
}

function BookingCard({ booking }: { booking: BookingSummary }) {
  return (
    <Link className="booking-history-card" to={`/app/bookings/${encodeURIComponent(booking.id)}`}>
      <div className="booking-history-card__heading">
        <div>
          <h2>{booking.title}</h2>
          <p>{booking.facility_name}</p>
        </div>
        <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
      </div>
      <div className="booking-history-card__meta">
        <span>{formatJakartaDate(booking.starts_at, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <span>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</span>
        <span>{booking.ticket_number}</span>
      </div>
    </Link>
  );
}

export function BookingHistoryPage() {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    revision: number;
    bookings: BookingSummary[];
    error: string | null;
  } | null>(null);
  const currentResult = result?.revision === revision ? result : null;
  const bookings = currentResult?.bookings ?? [];
  const loading = currentResult === null;
  const error = currentResult?.error ?? null;

  useEffect(() => {
    let active = true;

    void fetchBookings()
      .then((response) => {
        if (active) {
          setResult({ revision, bookings: response.data, error: null });
        }
      })
      .catch(() => {
        if (active) {
          setResult({
            revision,
            bookings: [],
            error: 'Riwayat peminjaman tidak dapat dimuat.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        setRevision((value) => value + 1);
      }
    };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return (
    <div className="booking-page">
      <header className="booking-page__header">
        <p className="eyebrow">Aktivitas akun</p>
        <h1>Riwayat Peminjaman</h1>
      </header>
      {loading && <LoadingState label="Memuat riwayat..." />}
      {error && <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />}
      {!loading && !error && bookings.length === 0 && (
        <Card>
          <EmptyState
            title="Belum ada pengajuan"
            description="Pilih fasilitas dan ajukan jadwal peminjaman pertamamu."
            action={<Link className="button button--primary" to="/app/calendar">Lihat kalender</Link>}
          />
        </Card>
      )}
      {!loading && !error && bookings.length > 0 && (
        <div className="booking-history-list">
          {bookings.map((booking) => <BookingCard booking={booking} key={booking.id} />)}
        </div>
      )}
    </div>
  );
}

export function BookingSubmittedPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const initialBooking = (location.state as { booking?: Booking } | null)?.booking;
  const bookingFromNavigation = initialBooking && initialBooking.id === bookingId ? initialBooking : null;
  const [result, setResult] = useState<{
    bookingId: string;
    booking: Booking | null;
    error: string | null;
  } | null>(null);
  const currentResult = result?.bookingId === bookingId ? result : null;
  const booking = bookingFromNavigation ?? currentResult?.booking ?? null;
  const loading = Boolean(bookingId) && !bookingFromNavigation && currentResult === null;
  const error = bookingFromNavigation
    ? null
    : !bookingId
      ? 'ID pengajuan tidak valid.'
      : currentResult?.error ?? null;

  useEffect(() => {
    if (!bookingId || bookingFromNavigation) {
      return;
    }

    let active = true;

    void fetchBooking(bookingId)
      .then((response) => {
        if (active) {
          setResult({ bookingId, booking: response.data, error: null });
        }
      })
      .catch((cause) => {
        if (active) {
          setResult({
            bookingId,
            booking: null,
            error: cause instanceof ApiError && cause.status === 404
              ? 'Pengajuan tidak ditemukan atau bukan milik akun ini.'
              : 'Detail pengajuan tidak dapat dimuat.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [bookingId, bookingFromNavigation]);

  if (loading) {
    return <LoadingState label="Memastikan pengajuan tersimpan..." />;
  }
  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }
  if (!booking) {
    return <Card><EmptyState title="Pengajuan tidak tersedia" description="Periksa kembali tautan pengajuan." /></Card>;
  }

  return (
    <div className="booking-submitted">
      <section className="booking-submitted__hero">
        <span className="booking-submitted__check" aria-hidden="true">✓</span>
        <h1>Pengajuan terkirim</h1>
        <p>Pengajuan peminjamanmu tercatat dan menunggu verifikasi Tim Sarpras.</p>
      </section>
      <Card className="booking-submitted__ticket">
        <span>Nomor tiket</span>
        <strong className="booking-submitted__number">{booking.ticket_number}</strong>
        <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
        <div>
          <strong>{booking.title}</strong>
          <p>{booking.facility_name} · {formatJakartaDate(booking.starts_at, {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })} · {formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</p>
        </div>
        <nav className="booking-submitted__actions" aria-label="Tindakan pengajuan">
          <Link className="button button--primary" to={`/app/bookings/${encodeURIComponent(booking.id)}`}>
            Lihat detail
          </Link>
          <Link className="button button--outline" to="/app/bookings">Riwayat peminjaman</Link>
        </nav>
      </Card>
    </div>
  );
}

export function BookingDetailPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState<{
    bookingId: string;
    booking: Booking | null;
    error: string | null;
  } | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [canceling, setCanceling] = useState(false);
  const currentResult = result?.bookingId === bookingId ? result : null;
  const booking = currentResult?.booking ?? null;
  const loading = Boolean(bookingId) && currentResult === null;
  const error = !bookingId
    ? 'ID pengajuan tidak valid.'
    : currentResult?.error ?? null;

  useEffect(() => {
    if (!bookingId) {
      return;
    }

    let active = true;

    void fetchBooking(bookingId)
      .then((response) => {
        if (active) {
          setResult({ bookingId, booking: response.data, error: null });
        }
      })
      .catch((cause) => {
        if (active) {
          setResult({
            bookingId,
            booking: null,
            error: cause instanceof ApiError && cause.status === 404
              ? 'Pengajuan tidak ditemukan atau bukan milik akun ini.'
              : 'Detail pengajuan tidak dapat dimuat.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  async function handleDocumentDownload() {
    if (!bookingId || downloading) {
      return;
    }

    setDownloading(true);
    setDocumentError(null);

    try {
      const blob = await downloadBookingDocument(bookingId);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = booking?.document_name ?? 'dokumen-pengajuan.pdf';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setDocumentError('Dokumen tidak dapat diunduh. Coba lagi atau muat ulang halaman.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleCancelBooking() {
    if (!bookingId || !booking || canceling) {
      return;
    }

    setCanceling(true);
    setCancelError(null);
    try {
      await cancelBooking(bookingId, cancelReason.trim() || undefined);
      const response = await fetchBooking(bookingId);
      setResult({ bookingId, booking: response.data, error: null });
      setCancelOpen(false);
      setCancelReason('');
    } catch (cause) {
      setCancelError(cause instanceof ApiError && cause.status === 409
        ? cause.message
        : 'Peminjaman tidak dapat dibatalkan. Coba lagi atau muat ulang halaman.');
    } finally {
      setCanceling(false);
    }
  }

  if (loading) {
    return <LoadingState label="Memuat detail pengajuan..." />;
  }
  if (error) {
    return <ErrorState message={error} onRetry={() => navigate(0)} />;
  }
  if (!booking) {
    return <Card><EmptyState title="Pengajuan tidak tersedia" description="Periksa kembali riwayat peminjamanmu." /></Card>;
  }

  return (
    <div className="booking-page">
      <header className="booking-page__header">
        <Link to="/app/bookings" className="booking-page__back">Kembali ke riwayat</Link>
        <h1>Detail pengajuan</h1>
      </header>
      <Card className="booking-detail">
        <div className="booking-detail__heading">
          <div>
            <p className="eyebrow">{booking.ticket_number}</p>
            <h2>{booking.title}</h2>
            <p>{booking.facility_name}</p>
          </div>
          <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
        </div>
        <dl className="booking-review__details">
          <div><dt>Penyelenggara</dt><dd>{booking.organizer}</dd></div>
          <div><dt>Penanggung jawab</dt><dd>{booking.pic_name}<small>{booking.pic_campus_id}</small></dd></div>
          <div><dt>Jumlah peserta</dt><dd>{booking.participants} orang</dd></div>
          <div><dt>Tanggal</dt><dd>{formatJakartaDate(booking.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
          <div><dt>Waktu</dt><dd>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</dd></div>
          {booking.description && <div><dt>Deskripsi</dt><dd>{booking.description}</dd></div>}
          {booking.rejection_reason && <div><dt>Alasan penolakan</dt><dd>{booking.rejection_reason}</dd></div>}
        </dl>
        <section className="booking-detail__timeline" aria-labelledby="booking-timeline-title">
          <h3 id="booking-timeline-title">Riwayat status</h3>
          <ol>
            {booking.status_events.map((event) => (
              <li key={`${event.to_status}-${event.created_at}`}>
                <span>{STATUS_LABELS[event.to_status]}</span>
                <time dateTime={event.created_at}>{formatJakartaDate(event.created_at, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })} · {formatJakartaTime(event.created_at)} WIB</time>
                {event.reason && <p>{event.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
        {booking.document_name && (
          <div className="booking-detail__document">
            <span>Dokumen: <strong>{booking.document_name}</strong></span>
            <div className="booking-detail__document-actions">
              <PdfDocumentPreview filename={booking.document_name} loadDocument={() => previewBookingDocument(booking.id)} />
              <Button variant="outline" onClick={() => void handleDocumentDownload()} disabled={downloading}>
                {downloading ? 'Mengunduh...' : 'Unduh dokumen'}
              </Button>
            </div>
          </div>
        )}
        {documentError && <p className="booking-form__message" role="alert">{documentError}</p>}
        <div className="booking-detail__actions">
          {booking.ticket_available ? (
            <Link className="button button--primary" to={`/app/bookings/${encodeURIComponent(booking.id)}/ticket`}>
              Lihat E-Ticket
            </Link>
          ) : (
            <p className="booking-detail__notice">
              E-ticket hanya tersedia setelah pengajuan berstatus Disetujui.
            </p>
          )}
          {booking.can_cancel && (
            <Button variant="outline" className="booking-detail__cancel" onClick={() => {
              setCancelError(null);
              setCancelOpen(true);
            }}>
              Batalkan peminjaman
            </Button>
          )}
        </div>
        <Dialog
          open={cancelOpen}
          onClose={() => {
            if (!canceling) {
              setCancelOpen(false);
            }
          }}
          title="Batalkan peminjaman?"
          className="booking-cancel-dialog"
        >
          <p>Jadwal yang sudah disetujui akan dilepas agar dapat digunakan kembali.</p>
          <Textarea
            label="Alasan pembatalan (opsional)"
            helperText="Maksimal 500 karakter."
            maxLength={500}
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
          />
          {cancelError && <p className="booking-form__message" role="alert">{cancelError}</p>}
          <div className="booking-cancel-dialog__actions">
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={canceling}>
              Kembali
            </Button>
            <Button onClick={() => void handleCancelBooking()} disabled={canceling}>
              {canceling ? 'Membatalkan...' : 'Ya, batalkan'}
            </Button>
          </div>
        </Dialog>
      </Card>
    </div>
  );
}
