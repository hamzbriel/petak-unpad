import { demoRole } from '../features/demo/session';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import backIcon from '../assets/icons/sprint-6-back.svg';
import downloadIcon from '../assets/icons/sprint-6-download.svg';
import { Card, EmptyState, ErrorState, LoadingState, StatusIndicator } from '../components/ui';
import {
  formatJakartaDateRange,
  formatJakartaDateTimeRange,
  formatJakartaTime,
} from '../lib/jakartaTime';
import { ApiError, downloadBookingTicketPdf, fetchBooking, verifyPublicTicket } from '../lib/api';
import type { Booking, PublicTicketVerification } from '../types/api';
import '../features/bookings/bookings.css';

export function ETicketPage() {
  const { bookingId } = useParams();
  const [result, setResult] = useState<{
    bookingId: string;
    booking: Booking | null;
    pdfUrl: string | null;
    qr?: string;
    error: string | null;
  } | null>(null);
  const currentResult = result?.bookingId === bookingId ? result : null;

  useEffect(() => {
    if (!bookingId) {
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    void (async () => {
      try {
        const response = await fetchBooking(bookingId);
        if (!active) {
          return;
        }

        if (!response.data.ticket_available) {
          setResult({
            bookingId,
            booking: response.data,
            pdfUrl: null,
            error: null,
          });
          return;
        }

        const pdf = await downloadBookingTicketPdf(bookingId);
        const qr = demoRole
          ? await (await import('../features/demo/pdf')).demoQr(response.data.ticket_number)
          : undefined;
        objectUrl = URL.createObjectURL(pdf);
        if (active) {
          setResult({
            bookingId,
            booking: response.data,
            pdfUrl: objectUrl,
            qr,
            error: null,
          });
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (cause) {
        if (active) {
          setResult({
            bookingId,
            booking: null,
            pdfUrl: null,
            error: cause instanceof ApiError && cause.status === 404
              ? 'Pengajuan tidak ditemukan atau bukan milik akun ini.'
              : cause instanceof ApiError && cause.status === 409
                ? 'E-ticket hanya tersedia selama pengajuan berstatus Disetujui.'
                : 'E-ticket tidak dapat dimuat. Coba muat ulang halaman.',
          });
        }
      }
    })();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [bookingId]);

  if (!bookingId) {
    return <ErrorState message="ID peminjaman tidak valid." onRetry={() => window.location.reload()} />;
  }
  if (!currentResult) {
    return <LoadingState label="Menyiapkan e-ticket..." />;
  }
  if (currentResult.error) {
    return <ErrorState message={currentResult.error} onRetry={() => window.location.reload()} />;
  }
  if (!currentResult.booking) {
    return <Card><EmptyState title="E-ticket tidak tersedia" description="Periksa kembali riwayat peminjamanmu." /></Card>;
  }

  const { booking, pdfUrl } = currentResult;

  return (
    <div className="booking-page booking-ticket-page">
      <header className="booking-ticket-page__header">
        <Link to={`/app/bookings/${encodeURIComponent(booking.id)}`} className="booking-ticket-page__back">
          <img src={backIcon} alt="" />
          <span>Kembali</span>
        </Link>
        <h1>E-Ticket</h1>
      </header>

      {!pdfUrl ? (
        <Card>
          <EmptyState
            title="E-ticket belum tersedia"
            description="E-ticket akan muncul setelah pengajuan berstatus Disetujui."
            action={<Link className="button button--outline" to={`/app/bookings/${encodeURIComponent(booking.id)}`}>Lihat detail pengajuan</Link>}
          />
        </Card>
      ) : (
        <>
          <div className="booking-ticket-page__status">
            <StatusIndicator tone="success" label="Disetujui" />
            <span>Jadwal sudah dikunci di kalender</span>
          </div>
          <Card className="booking-ticket-card">
            <div className="booking-ticket-card__header">
              <span>E-Ticket Peminjaman Fasilitas</span>
              <h2>{booking.title}</h2>
              <p>{booking.facility_name}</p>
            </div>
            <dl className="booking-ticket-card__details">
              <div>
                <dt>Tanggal</dt>
                <dd>{formatJakartaDateRange(booking.starts_at, booking.ends_at, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}</dd>
              </div>
              <div>
                <dt>Waktu</dt>
                <dd>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</dd>
              </div>
              <div>
                <dt>Penanggung jawab</dt>
                <dd>{booking.pic_name}</dd>
              </div>
              <div>
                <dt>Peserta</dt>
                <dd>{booking.participants} orang</dd>
              </div>
            </dl>
            <div className="booking-ticket-card__number">
              <span>Nomor tiket</span>
              <strong>{booking.ticket_number}</strong>
            </div>
            <div className="booking-ticket-card__preview">
              {currentResult.qr
                ? <img src={currentResult.qr} alt="QR simulasi, tidak berlaku untuk akses fasilitas" style={{ margin: 'auto', width: 196 }} />
                : <iframe title="Pratinjau PDF e-ticket dengan QR verifikasi" src={pdfUrl} />}
            </div>
            <p className="booking-ticket-card__note">
              {demoRole ? 'Tiket dan QR simulasi tidak berlaku untuk akses fasilitas.' : 'Tunjukkan e-ticket ini kepada petugas gedung saat pembukaan akses fasilitas.'}
            </p>
            <a className="button button--primary booking-ticket-card__download" href={pdfUrl} download={`${booking.ticket_number}.pdf`}>
              <img src={downloadIcon} alt="" />
              Unduh E-Ticket (PDF)
            </a>
          </Card>
        </>
      )}
    </div>
  );
}

export function TicketVerificationPage() {
  const { token } = useParams();
  const [result, setResult] = useState<{
    token: string;
    verification: PublicTicketVerification | null;
    error: string | null;
  } | null>(null);
  const currentResult = result?.token === token ? result : null;

  useEffect(() => {
    if (!token) {
      return;
    }

    let active = true;
    void verifyPublicTicket(token)
      .then((response) => {
        if (active) {
          setResult({ token, verification: response.data, error: null });
        }
      })
      .catch(() => {
        if (active) {
          setResult({
            token,
            verification: null,
            error: 'Verifikasi tiket tidak dapat dilakukan. Periksa koneksi lalu coba lagi.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (!token || !currentResult) {
    return <LoadingState label="Memverifikasi e-ticket..." />;
  }
  if (currentResult.error) {
    return <ErrorState message={currentResult.error} onRetry={() => window.location.reload()} />;
  }

  const ticket = currentResult.verification;
  if (!ticket || ticket.status === 'INVALID') {
    return (
      <div className="ticket-verification-page">
        <Card>
          <StatusIndicator tone="error" label="E-ticket tidak valid" />
          <h1>E-ticket tidak dapat diverifikasi</h1>
          <p>Periksa kembali QR atau hubungi petugas Sarpras.</p>
        </Card>
      </div>
    );
  }

  const statusLabels = {
    APPROVED: 'Disetujui',
    COMPLETED: 'Selesai',
    CANCELLED: 'Dibatalkan',
    REJECTED: 'Ditolak',
    PENDING: 'Menunggu verifikasi',
  } as const;
  const timeRange = ticket.starts_at && ticket.ends_at
    ? formatJakartaDateTimeRange(ticket.starts_at, ticket.ends_at)
    : null;

  return (
    <div className="ticket-verification-page">
      <Card>
        <StatusIndicator
          tone={ticket.valid ? 'success' : ticket.status === 'CANCELLED' || ticket.status === 'REJECTED' ? 'error' : 'warning'}
          label={ticket.valid ? 'Tiket valid' : `Tiket ${statusLabels[ticket.status] ?? 'tidak aktif'}`}
        />
        <h1>{ticket.title ?? 'Status e-ticket'}</h1>
        <dl className="ticket-verification-page__details">
          {ticket.facility_name && <div><dt>Fasilitas</dt><dd>{ticket.facility_name}</dd></div>}
          {timeRange && <div><dt>Jadwal</dt><dd>{timeRange}</dd></div>}
          <div><dt>Status</dt><dd>{statusLabels[ticket.status] ?? 'Tidak valid'}</dd></div>
        </dl>
        <p>
          {ticket.valid
            ? 'Jadwal peminjaman ini aktif saat ini.'
            : 'Tiket ini tidak sedang berlaku. Cocokkan status dan jadwal dengan petugas.'}
        </p>
      </Card>
    </div>
  );
}
