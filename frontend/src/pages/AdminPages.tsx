import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, ErrorState, LoadingState, Select, StatusIndicator, Textarea } from '../components/ui';
import { PdfDocumentPreview } from '../components/PdfDocumentPreview';
import {
  ApiError,
  approveAdminBooking,
  cancelAdminClosure,
  createAdminClosure,
  downloadAdminBookingDocument,
  fetchAdminBooking,
  fetchAdminBookings,
  fetchAdminClosures,
  fetchAdminOverview,
  fetchFacilities,
  previewAdminBookingDocument,
  rejectAdminBooking,
} from '../lib/api';
import { formatJakartaDate, formatJakartaTime } from '../lib/jakartaTime';
import type { AdminBookingDetail, AdminBookingSummary, BookingStatus, Facility, FacilityClosure } from '../types/api';
import '../features/admin/admin.css';

const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Menunggu',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
  COMPLETED: 'Selesai',
};

function statusTone(status: BookingStatus): 'success' | 'warning' | 'error' | 'neutral' {
  if (status === 'APPROVED' || status === 'COMPLETED') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED') return 'error';
  return 'neutral';
}

function formatClosureInterval(startsAt: string, endsAt: string): string {
  const dateOptions: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  const startDate = formatJakartaDate(startsAt, dateOptions);
  const endDate = formatJakartaDate(endsAt, dateOptions);

  return `${startDate} ${formatJakartaTime(startsAt)} – ${endDate} ${formatJakartaTime(endsAt)}`;
}

export function AdminDashboardPage() {
  const [revision, setRevision] = useState(0);
  const [overview, setOverview] = useState<{ pending: number; approved: number; rejected: number; active_closures: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchAdminOverview()
      .then((response) => {
        if (active) {
          setOverview(response.data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError('Ringkasan admin tidak dapat dimuat.');
        }
      });
    return () => { active = false; };
  }, [revision]);

  if (error) return <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />;
  if (!overview) return <LoadingState label="Memuat dashboard Sarpras..." />;

  return (
    <div className="admin-page">
      <header className="admin-page__header">
        <div><p className="eyebrow">Sarpras</p><h1>Dashboard Review</h1></div>
        <Link className="button button--primary" to="/admin/bookings">Tinjau pengajuan</Link>
      </header>
      <div className="admin-overview">
        <Card><strong>{overview.pending}</strong><span>Menunggu review</span></Card>
        <Card><strong>{overview.approved}</strong><span>Disetujui</span></Card>
        <Card><strong>{overview.rejected}</strong><span>Ditolak</span></Card>
        <Card><strong>{overview.active_closures}</strong><span>Penutupan aktif</span></Card>
      </div>
      <div className="admin-shortcuts">
        <Link className="admin-shortcut" to="/admin/bookings"><strong>Antrean peminjaman</strong><span>Kelola pengajuan fasilitas yang menjadi kewenangan Anda.</span></Link>
        <Link className="admin-shortcut" to="/admin/closures"><strong>Penutupan fasilitas</strong><span>Tambahkan atau batalkan jadwal penutupan.</span></Link>
      </div>
    </div>
  );
}

export function AdminBookingsPage() {
  const [status, setStatus] = useState('PENDING');
  const [revision, setRevision] = useState(0);
  const [bookings, setBookings] = useState<AdminBookingSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchAdminBookings({ status: status || undefined, per_page: 100 })
      .then((response) => {
        if (active) {
          setBookings(response.data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('Antrean pengajuan tidak dapat dimuat.');
      });
    return () => { active = false; };
  }, [status, revision]);

  return (
    <div className="admin-page">
      <header className="admin-page__header"><div><p className="eyebrow">Pengajuan fasilitas</p><h1>Antrean Peminjaman</h1></div></header>
      <div className="admin-filter">
        <Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Semua status</option>
          <option value="PENDING">Menunggu</option>
          <option value="APPROVED">Disetujui</option>
          <option value="REJECTED">Ditolak</option>
          <option value="CANCELLED">Dibatalkan</option>
          <option value="COMPLETED">Selesai</option>
        </Select>
      </div>
      {error && <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />}
      {!error && bookings === null && <LoadingState label="Memuat antrean..." />}
      {!error && bookings !== null && bookings.length === 0 && (
        <Card><EmptyState title="Tidak ada pengajuan" description="Tidak ada pengajuan yang cocok dengan filter saat ini." /></Card>
      )}
      {!error && bookings !== null && bookings.length > 0 && (
        <div className="admin-booking-list">
          {bookings.map((booking) => (
            <Link className="admin-booking-card" key={booking.id} to={`/admin/bookings/${encodeURIComponent(booking.id)}`}>
              <div><p className="eyebrow">{booking.ticket_number}</p><h2>{booking.title}</h2><p>{booking.facility_name} · {booking.organizer}</p></div>
              <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
              <div className="admin-booking-card__meta"><span>{formatJakartaDate(booking.starts_at, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</span></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminBookingDetailPage() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState<AdminBookingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [documentError, setDocumentError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    let active = true;
    void fetchAdminBooking(bookingId)
      .then((response) => {
        if (active) {
          setBooking(response.data);
          setError(null);
        }
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof ApiError && cause.status === 404
            ? 'Pengajuan tidak ditemukan atau berada di luar cakupan fasilitas Anda.'
            : 'Detail pengajuan tidak dapat dimuat.');
        }
      });
    return () => { active = false; };
  }, [bookingId, revision]);

  async function handleApprove() {
    if (!bookingId || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const response = await approveAdminBooking(bookingId);
      setBooking(response.data);
      setApproveOpen(false);
    } catch (cause) {
      setActionError(cause instanceof ApiError
        ? cause.code === 'BOOKING_CONFLICT'
          ? 'Persetujuan ditolak karena jadwal sudah digunakan atau bentrok dengan penutupan.'
          : cause.message
        : 'Persetujuan gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReject(event: FormEvent) {
    event.preventDefault();
    if (!bookingId || busy) return;
    if (reason.trim().length < 10) {
      setReasonError('Alasan penolakan minimal 10 karakter.');
      return;
    }
    setBusy(true);
    setReasonError(null);
    setActionError(null);
    try {
      const result = await rejectAdminBooking(bookingId, reason.trim());
      setBooking(result.data);
      setRejectOpen(false);
      setReason('');
    } catch (cause) {
      setActionError(cause instanceof ApiError ? cause.message : 'Penolakan gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDocument() {
    if (!bookingId) return;
    setDocumentError(null);
    try {
      const blob = await downloadAdminBookingDocument(bookingId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = booking?.document_name ?? 'dokumen-pengajuan.pdf';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setDocumentError(cause instanceof ApiError && cause.status === 403
        ? 'Anda tidak memiliki akses ke dokumen pengajuan ini.'
        : 'Dokumen tidak dapat diunduh.');
    }
  }

  if (error) return <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />;
  if (!booking) return <LoadingState label="Memuat detail pengajuan..." />;

  return (
    <div className="admin-page">
      <header className="admin-page__header">
        <div><Link className="admin-page__back" to="/admin/bookings">Kembali ke antrean</Link><p className="eyebrow">{booking.ticket_number}</p><h1>{booking.title}</h1></div>
        <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
      </header>
      {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
      <Card className="admin-detail">
        <dl className="admin-detail__grid">
          <div><dt>Fasilitas</dt><dd>{booking.facility_name}</dd></div>
          <div><dt>Penyelenggara</dt><dd>{booking.organizer}</dd></div>
          <div><dt>Penanggung jawab</dt><dd>{booking.pic_name}<small>{booking.pic_campus_id}</small></dd></div>
          <div><dt>Pemohon</dt><dd>{booking.submitter?.name ?? 'Tidak tersedia'}</dd></div>
          <div><dt>Peserta</dt><dd>{booking.participants} orang</dd></div>
          <div><dt>Jadwal</dt><dd>{formatJakartaDate(booking.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}<small>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</small></dd></div>
        </dl>
        {booking.description && <div className="admin-detail__description"><dt>Deskripsi</dt><dd>{booking.description}</dd></div>}
        {booking.document_name && (
          <div className="admin-detail__document"><span>Dokumen pendukung</span><strong>{booking.document_name}</strong><div className="admin-detail__document-actions"><PdfDocumentPreview filename={booking.document_name} loadDocument={() => previewAdminBookingDocument(booking.id)} /><Button variant="outline" onClick={() => void handleDocument()}>Unduh dokumen</Button></div></div>
        )}
        {documentError && <p className="admin-page__message" role="alert">{documentError}</p>}
        {booking.rejection_reason && <div className="admin-detail__reason"><strong>Alasan penolakan</strong><p>{booking.rejection_reason}</p></div>}
        <section className="admin-detail__timeline" aria-labelledby="admin-timeline-title">
          <h2 id="admin-timeline-title">Riwayat status</h2>
          <ol>{booking.status_events.map((event) => <li key={`${event.to_status}-${event.created_at}`}><strong>{STATUS_LABELS[event.to_status]}</strong><time dateTime={event.created_at}>{formatJakartaDate(event.created_at, { day: 'numeric', month: 'short', year: 'numeric' })} · {formatJakartaTime(event.created_at)} WIB</time>{event.reason && <p>{event.reason}</p>}</li>)}</ol>
        </section>
      </Card>
      {booking.status === 'PENDING' && (
        <div className="admin-detail__actions">
          <Button variant="outline" onClick={() => setRejectOpen(true)}>Tolak</Button>
          <Button onClick={() => setApproveOpen(true)}>Setujui peminjaman</Button>
        </div>
      )}
      <Dialog open={approveOpen} onClose={() => setApproveOpen(false)} title="Setujui peminjaman?">
        <p>Persetujuan akan mengunci jadwal dan mengubah status menjadi Disetujui.</p>
        {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
        <div className="dialog__actions"><Button variant="outline" onClick={() => setApproveOpen(false)}>Batal</Button><Button onClick={() => void handleApprove()} disabled={busy}>{busy ? 'Memproses...' : 'Setujui'}</Button></div>
      </Dialog>
      <Dialog open={rejectOpen} onClose={() => setRejectOpen(false)} title="Tolak peminjaman">
        <form onSubmit={handleReject}>
          <Textarea label="Alasan penolakan" value={reason} onChange={(event) => setReason(event.target.value)} error={reasonError ?? undefined} helperText="Minimal 10 karakter." rows={5} />
          {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
          <div className="dialog__actions"><Button variant="outline" onClick={() => setRejectOpen(false)}>Batal</Button><Button type="submit" disabled={busy}>{busy ? 'Memproses...' : 'Tolak pengajuan'}</Button></div>
        </form>
      </Dialog>
    </div>
  );
}

export function AdminClosuresPage() {
  const [closures, setClosures] = useState<FacilityClosure[] | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [facilityId, setFacilityId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchAdminClosures(), fetchFacilities({ per_page: 100 })])
      .then(([closureResponse, facilityResponse]) => {
        if (active) {
          setClosures(closureResponse.data);
          setFacilities(facilityResponse.data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('Data penutupan tidak dapat dimuat.');
      });
    return () => { active = false; };
  }, [revision]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!facilityId || !startsAt || !endsAt || reason.trim().length < 10) {
      setError('Lengkapi fasilitas, jadwal, dan alasan minimal 10 karakter.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createAdminClosure({
        facility_id: facilityId,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        reason: reason.trim(),
      });
      setCreateOpen(false);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Penutupan fasilitas gagal dibuat.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(closureId: string) {
    setBusy(true);
    setError(null);
    try {
      await cancelAdminClosure(closureId);
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Penutupan tidak dapat dibatalkan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page__header"><div><p className="eyebrow">Ketersediaan fasilitas</p><h1>Penutupan Fasilitas</h1></div><Button onClick={() => setCreateOpen(true)}>Buat penutupan</Button></header>
      {error && <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />}
      {closures === null && <LoadingState label="Memuat penutupan..." />}
      {closures !== null && closures.length === 0 && <Card><EmptyState title="Belum ada penutupan" description="Tidak ada jadwal penutupan fasilitas." /></Card>}
      {closures !== null && closures.length > 0 && (
        <div className="admin-closure-list">
          {closures.map((closure) => (
            <Card className="admin-closure-card" key={closure.id}>
              <div><h2>{closure.facility_name ?? 'Fasilitas'}</h2><p>{formatClosureInterval(closure.starts_at, closure.ends_at)}</p><span>{closure.reason}</span></div>
              {closure.cancelled_at
                ? <StatusIndicator tone="neutral" label="Dibatalkan" />
                : <Button variant="outline" onClick={() => void handleCancel(closure.id)} disabled={busy}>Batalkan</Button>}
            </Card>
          ))}
        </div>
      )}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Buat penutupan fasilitas">
        <form onSubmit={handleCreate}>
          <Select label="Fasilitas" value={facilityId} onChange={(event) => setFacilityId(event.target.value)}>
            <option value="">Pilih fasilitas</option>
            {facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name}</option>)}
          </Select>
          <label className="form-field"><span className="form-field__label">Mulai</span><input className="form-control" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
          <label className="form-field"><span className="form-field__label">Selesai</span><input className="form-control" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label>
          <Textarea label="Alasan penutupan" value={reason} onChange={(event) => setReason(event.target.value)} helperText="Minimal 10 karakter." rows={4} />
          <div className="dialog__actions"><Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button><Button type="submit" disabled={busy}>{busy ? 'Memproses...' : 'Buat penutupan'}</Button></div>
        </form>
      </Dialog>
    </div>
  );
}
