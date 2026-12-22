import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, ErrorState, Input, LoadingState, Select, StatusIndicator, Textarea } from '../components/ui';
import { PdfDocumentPreview } from '../components/PdfDocumentPreview';
import {
  ApiError,
  approveAdminBooking,
  cancelAdminCampusEvent,
  cancelAdminClosure,
  createAdminCampusEvent,
  createAdminClosure,
  downloadAdminBookingDocument,
  fetchAdminBooking,
  fetchAdminCampusEvents,
  fetchAdminBookings,
  fetchAdminClosures,
  fetchAdminOverview,
  fetchFacilities,
  previewAdminBookingDocument,
  rejectAdminBooking,
} from '../lib/api';
import { formatJakartaDate, formatJakartaDateRange, formatJakartaTime } from '../lib/jakartaTime';
import type {
  AdminBookingDetail,
  AdminBookingSummary,
  AdminCampusEvent,
  BookingStatus,
  Facility,
  FacilityClosure,
} from '../types/api';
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

type AdminSection = 'overview' | 'bookings' | 'events' | 'closures';

const ADMIN_SECTIONS: { id: AdminSection; label: string; to: string }[] = [
  { id: 'overview', label: 'Dashboard', to: '/admin' },
  { id: 'bookings', label: 'Pengajuan', to: '/admin/bookings' },
  { id: 'events', label: 'Kegiatan', to: '/admin/events' },
  { id: 'closures', label: 'Penutupan', to: '/admin/closures' },
];

function AdminPageFrame({ section, children }: { section: AdminSection; children: ReactNode }) {
  return (
    <div className="admin-page">
      <div className="admin-workspace">
        <div className="admin-workspace__context">
          <strong>Admin Sarpras</strong>
          <span>Akses sesuai cakupan fasilitas Anda</span>
        </div>
        <nav className="admin-nav" aria-label="Navigasi admin">
          {ADMIN_SECTIONS.map((item) => (
            <Link
              key={item.id}
              className={`admin-nav__link${section === item.id ? ' admin-nav__link--active' : ''}`}
              to={item.to}
              aria-current={section === item.id ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}

function AdminPageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="admin-page__header">
      <div className="admin-page__heading">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="admin-page__description">{description}</p>
      </div>
      {action && <div className="admin-page__header-action">{action}</div>}
    </header>
  );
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
    <AdminPageFrame section="overview">
      <AdminPageHeader
        eyebrow="Ringkasan operasional"
        title="Dashboard Admin"
        description="Pantau pengajuan peminjaman dan ketersediaan fasilitas dalam cakupan Anda."
        action={<Link className="button button--primary" to="/admin/bookings">Tinjau pengajuan</Link>}
      />
      <div className="admin-overview">
        <Card className="admin-metric admin-metric--pending">
          <span className="admin-metric__label">Menunggu review</span>
          <strong>{overview.pending}</strong>
          <span className="admin-metric__hint">Pengajuan perlu ditinjau</span>
        </Card>
        <Card className="admin-metric">
          <span className="admin-metric__label">Disetujui</span>
          <strong>{overview.approved}</strong>
          <span className="admin-metric__hint">Peminjaman yang disetujui</span>
        </Card>
        <Card className="admin-metric">
          <span className="admin-metric__label">Ditolak</span>
          <strong>{overview.rejected}</strong>
          <span className="admin-metric__hint">Pengajuan yang ditolak</span>
        </Card>
        <Card className="admin-metric">
          <span className="admin-metric__label">Penutupan aktif</span>
          <strong>{overview.active_closures}</strong>
          <span className="admin-metric__hint">Jadwal fasilitas ditutup</span>
        </Card>
      </div>
      <section className="admin-section" aria-labelledby="admin-shortcuts-title">
        <div className="admin-section__heading">
          <div>
            <p className="eyebrow">Akses cepat</p>
            <h2 id="admin-shortcuts-title">Kelola aktivitas</h2>
          </div>
        </div>
      <div className="admin-shortcuts">
        <Link className="admin-shortcut" to="/admin/bookings">
          <span className="admin-shortcut__eyebrow">Persetujuan</span>
          <strong>Antrean peminjaman</strong>
          <span>Periksa jadwal, pemohon, dan dokumen pendukung sebelum mengambil keputusan.</span>
          <span className="admin-shortcut__action">Buka antrean <span aria-hidden="true">→</span></span>
        </Link>
        <Link className="admin-shortcut" to="/admin/closures">
          <span className="admin-shortcut__eyebrow">Ketersediaan</span>
          <strong>Penutupan fasilitas</strong>
          <span>Atur jadwal penutupan atau tinjau penutupan yang sudah dibuat.</span>
          <span className="admin-shortcut__action">Kelola penutupan <span aria-hidden="true">→</span></span>
        </Link>
      </div>
      </section>
    </AdminPageFrame>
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
    <AdminPageFrame section="bookings">
      <AdminPageHeader
        eyebrow="Pengajuan fasilitas"
        title="Antrean peminjaman"
        description="Tinjau pengajuan yang masuk untuk fasilitas dalam cakupan Anda."
      />
      <div className="admin-queue-toolbar">
        <Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Semua status</option>
          <option value="PENDING">Menunggu</option>
          <option value="APPROVED">Disetujui</option>
          <option value="REJECTED">Ditolak</option>
          <option value="CANCELLED">Dibatalkan</option>
          <option value="COMPLETED">Selesai</option>
        </Select>
        <span className="admin-queue-count" aria-live="polite">
          {bookings === null ? 'Memuat pengajuan…' : `${bookings.length} pengajuan ditampilkan`}
        </span>
      </div>
      {error && <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />}
      {!error && bookings === null && <LoadingState label="Memuat antrean..." />}
      {!error && bookings !== null && bookings.length === 0 && (
        <Card className="admin-empty-card">
          <EmptyState title="Tidak ada pengajuan" description="Tidak ada pengajuan yang cocok dengan filter saat ini." />
        </Card>
      )}
      {!error && bookings !== null && bookings.length > 0 && (
        <div className="admin-booking-list">
          {bookings.map((booking) => (
            <Link className="admin-booking-card" key={booking.id} to={`/admin/bookings/${encodeURIComponent(booking.id)}`}>
              <div className="admin-booking-card__top">
                <p className="eyebrow">{booking.ticket_number}</p>
                <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
              </div>
              <div className="admin-booking-card__body">
                <h2>{booking.title}</h2>
                <p>{booking.facility_name} <span aria-hidden="true">·</span> {booking.organizer}</p>
              </div>
              <div className="admin-booking-card__meta">
                <span><small>Tanggal</small>{formatJakartaDateRange(booking.starts_at, booking.ends_at)}</span>
                <span><small>Waktu</small>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</span>
              </div>
              <span className="admin-booking-card__action">Lihat detail <span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      )}
    </AdminPageFrame>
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
    if (reason.trim().length < 10 || reason.trim().length > 500) {
      setReasonError('Alasan penolakan harus terdiri dari 10–500 karakter.');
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
    <AdminPageFrame section="bookings">
      <Link className="admin-page__back" to="/admin/bookings"><span aria-hidden="true">←</span> Kembali ke antrean</Link>
      <AdminPageHeader
        eyebrow={`Detail pengajuan · ${booking.ticket_number}`}
        title={booking.title}
        description="Periksa informasi peminjaman dan riwayat status pengajuan."
        action={<StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />}
      />
      {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
      <div className="admin-detail-layout">
        <Card className="admin-detail">
          <section className="admin-detail__section" aria-labelledby="admin-booking-summary-title">
            <div className="admin-section__heading">
              <div>
                <p className="eyebrow">Ringkasan</p>
                <h2 id="admin-booking-summary-title">Informasi peminjaman</h2>
              </div>
            </div>
            <dl className="admin-detail__grid">
              <div><dt>Fasilitas</dt><dd>{booking.facility_name}</dd></div>
              <div><dt>Penyelenggara</dt><dd>{booking.organizer}</dd></div>
              <div><dt>Penanggung jawab</dt><dd>{booking.pic_name}<small>{booking.pic_campus_id}</small></dd></div>
              <div><dt>Pemohon</dt><dd>{booking.submitter?.name ?? 'Tidak tersedia'}</dd></div>
              <div><dt>Peserta</dt><dd>{booking.participants} orang</dd></div>
              <div><dt>Jadwal</dt><dd>{formatJakartaDateRange(booking.starts_at, booking.ends_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}<small>{formatJakartaTime(booking.starts_at)}–{formatJakartaTime(booking.ends_at)} WIB</small></dd></div>
            </dl>
          </section>
          {booking.description && (
            <section className="admin-detail__description" aria-labelledby="admin-booking-description-title">
              <h2 id="admin-booking-description-title">Deskripsi kegiatan</h2>
              <p>{booking.description}</p>
            </section>
          )}
          {booking.document_name && (
            <section className="admin-detail__document" aria-label="Dokumen pendukung">
              <div className="admin-detail__document-info">
                <span>Dokumen pendukung</span>
                <strong>{booking.document_name}</strong>
              </div>
              <div className="admin-detail__document-actions">
                <PdfDocumentPreview booking={booking} filename={booking.document_name} loadDocument={() => previewAdminBookingDocument(booking.id)} />
                <Button variant="outline" onClick={() => void handleDocument()}>Unduh dokumen</Button>
              </div>
            </section>
          )}
          {documentError && <p className="admin-page__message" role="alert">{documentError}</p>}
          {booking.rejection_reason && (
            <section className="admin-detail__reason" aria-labelledby="admin-booking-reason-title">
              <h2 id="admin-booking-reason-title">Alasan penolakan</h2>
              <p>{booking.rejection_reason}</p>
            </section>
          )}
          <section className="admin-detail__timeline" aria-labelledby="admin-timeline-title">
            <div className="admin-section__heading">
              <div>
                <p className="eyebrow">Jejak perubahan</p>
                <h2 id="admin-timeline-title">Riwayat status</h2>
              </div>
            </div>
            <ol>{booking.status_events.map((event) => <li key={`${event.to_status}-${event.created_at}`}><strong>{STATUS_LABELS[event.to_status]}</strong><time dateTime={event.created_at}>{formatJakartaDate(event.created_at, { day: 'numeric', month: 'short', year: 'numeric' })} · {formatJakartaTime(event.created_at)} WIB</time>{event.reason && <p>{event.reason}</p>}</li>)}</ol>
          </section>
        </Card>
        <aside className="admin-review-panel" aria-label="Panel keputusan pengajuan">
          <Card className="admin-review-panel__card">
            <p className="eyebrow">{booking.status === 'PENDING' ? 'Perlu ditindaklanjuti' : 'Keputusan review'}</p>
            <h2>{booking.status === 'PENDING' ? 'Tinjau pengajuan' : 'Pengajuan telah ditinjau'}</h2>
            <p className="admin-review-panel__description">
              {booking.status === 'PENDING'
                ? 'Pastikan jadwal, fasilitas, dan dokumen sudah sesuai sebelum menentukan keputusan.'
                : 'Tindakan review untuk pengajuan ini sudah selesai.'}
            </p>
            {booking.status === 'PENDING' ? (
              <div className="admin-detail__actions">
                <Button variant="outline" onClick={() => setRejectOpen(true)}>Tolak pengajuan</Button>
                <Button onClick={() => setApproveOpen(true)}>Setujui peminjaman</Button>
              </div>
            ) : (
              <StatusIndicator tone={statusTone(booking.status)} label={STATUS_LABELS[booking.status]} />
            )}
          </Card>
        </aside>
      </div>
      <Dialog open={approveOpen} onClose={() => setApproveOpen(false)} title="Setujui peminjaman?">
        <p>Persetujuan akan mengunci jadwal dan mengubah status menjadi Disetujui.</p>
        {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
        <div className="dialog__actions"><Button variant="outline" onClick={() => setApproveOpen(false)}>Batal</Button><Button onClick={() => void handleApprove()} disabled={busy}>{busy ? 'Memproses...' : 'Setujui'}</Button></div>
      </Dialog>
      <Dialog open={rejectOpen} onClose={() => setRejectOpen(false)} title="Tolak peminjaman">
        <form onSubmit={handleReject}>
          <Textarea label="Alasan penolakan" value={reason} onChange={(event) => setReason(event.target.value)} error={reasonError ?? undefined} helperText="10–500 karakter." rows={5} />
          {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
          <div className="dialog__actions"><Button variant="outline" onClick={() => setRejectOpen(false)}>Batal</Button><Button type="submit" disabled={busy}>{busy ? 'Memproses...' : 'Tolak pengajuan'}</Button></div>
        </form>
      </Dialog>
    </AdminPageFrame>
  );
}

export function AdminClosuresPage() {
  const [closures, setClosures] = useState<FacilityClosure[] | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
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
    if (!facilityId) return setFormError('Pilih fasilitas yang akan ditutup.');
    if (!startsAt || !endsAt) return setFormError('Isi waktu mulai dan selesai penutupan.');
    if (Date.parse(endsAt) <= Date.parse(startsAt)) {
      return setFormError('Waktu selesai penutupan harus setelah waktu mulai.');
    }
    if (reason.trim().length < 10 || reason.trim().length > 500) {
      return setFormError('Alasan penutupan harus terdiri dari 10–500 karakter.');
    }
    setBusy(true);
    setFormError(null);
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
      setFormError(cause instanceof ApiError ? cause.message : 'Penutupan fasilitas gagal dibuat.');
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
    <AdminPageFrame section="closures">
      <AdminPageHeader
        eyebrow="Ketersediaan fasilitas"
        title="Penutupan fasilitas"
        description="Atur jadwal fasilitas tidak tersedia dan pantau penutupan yang sudah tercatat."
        action={<Button onClick={() => { setFormError(null); setCreateOpen(true); }}>Buat penutupan</Button>}
      />
      {error && <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />}
      {!error && closures === null && <LoadingState label="Memuat penutupan..." />}
      {!error && closures !== null && closures.length === 0 && (
        <Card className="admin-empty-card">
          <EmptyState
            title="Belum ada penutupan"
            description="Buat penutupan saat fasilitas perlu tidak tersedia untuk peminjaman."
            action={<Button onClick={() => { setFormError(null); setCreateOpen(true); }}>Buat penutupan</Button>}
          />
        </Card>
      )}
      {closures !== null && closures.length > 0 && (
        <div className="admin-closure-list">
          {closures.map((closure) => (
            <Card className="admin-closure-card" key={closure.id}>
              <div className="admin-closure-card__content">
                <div className="admin-closure-card__heading">
                  <div>
                    <p className="eyebrow">Fasilitas</p>
                    <h2>{closure.facility_name ?? 'Fasilitas'}</h2>
                  </div>
                  {closure.cancelled_at
                    ? <StatusIndicator tone="neutral" label="Dibatalkan" />
                    : <StatusIndicator tone="warning" label="Terjadwal" />}
                </div>
                <p className="admin-closure-card__schedule">{formatClosureInterval(closure.starts_at, closure.ends_at)}</p>
                <p className="admin-closure-card__reason"><span>Alasan penutupan</span>{closure.reason}</p>
              </div>
              {closure.cancelled_at
                ? null
                : <Button variant="outline" onClick={() => void handleCancel(closure.id)} disabled={busy}>Batalkan penutupan</Button>}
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
          <Textarea label="Alasan penutupan" value={reason} onChange={(event) => setReason(event.target.value)} helperText="10–500 karakter." rows={4} />
          {formError && <p className="admin-page__message" role="alert">{formError}</p>}
          <div className="dialog__actions"><Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button><Button type="submit" disabled={busy}>{busy ? 'Memproses...' : 'Buat penutupan'}</Button></div>
        </form>
      </Dialog>
    </AdminPageFrame>
  );
}

export function AdminCampusEventsPage() {
  const [events, setEvents] = useState<AdminCampusEvent[] | null>(null);
  const [facilities, setFacilities] = useState<{ id: string; name: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<AdminCampusEvent | null>(null);
  const [facilityId, setFacilityId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [minDateTime, setMinDateTime] = useState('');

  function openCreateDialog() {
    const now = new Date();
    setMinDateTime(new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
    setFormError(null);
    setCreateOpen(true);
  }

  useEffect(() => {
    let active = true;
    void fetchAdminCampusEvents()
      .then((response) => {
        if (active) {
          setEvents(response.data);
          setFacilities(response.meta.facilities);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (active) setLoadError('Data kegiatan tidak dapat dimuat.');
      });

    return () => { active = false; };
  }, [revision]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const starts = new Date(startsAt);
    const ends = new Date(endsAt);
    if (!facilityId) return setFormError('Pilih fasilitas kegiatan.');
    if (title.trim().length < 3) return setFormError('Nama kegiatan minimal 3 karakter.');
    if (!startsAt || !endsAt) return setFormError('Isi waktu mulai dan selesai kegiatan.');
    if (starts.getTime() <= Date.now()) return setFormError('Waktu mulai kegiatan harus di masa mendatang.');
    if (ends <= starts) return setFormError('Waktu selesai kegiatan harus setelah waktu mulai.');

    setBusy(true);
    setFormError(null);
    try {
      await createAdminCampusEvent({
        facility_id: facilityId,
        title: title.trim(),
        description: description.trim() || null,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
      });
      setCreateOpen(false);
      setFacilityId('');
      setTitle('');
      setDescription('');
      setStartsAt('');
      setEndsAt('');
      setRevision((value) => value + 1);
    } catch (cause) {
      setFormError(cause instanceof ApiError ? cause.message : 'Kegiatan gagal dibuat.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!cancelTarget) return;
    setBusy(true);
    setActionError(null);
    try {
      await cancelAdminCampusEvent(cancelTarget.id);
      setCancelTarget(null);
      setRevision((value) => value + 1);
    } catch (cause) {
      setActionError(cause instanceof ApiError ? cause.message : 'Kegiatan tidak dapat dibatalkan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPageFrame section="events">
      <AdminPageHeader
        eyebrow="Informasi kampus"
        title="Kegiatan"
        description="Publikasikan informasi kegiatan kampus pada beranda. Kegiatan hanya dapat dikelola untuk fasilitas dalam cakupan Anda."
        action={<Button onClick={openCreateDialog} disabled={facilities.length === 0}>Tambah kegiatan</Button>}
      />
      {actionError && <p className="admin-page__message" role="alert">{actionError}</p>}
      {loadError && <ErrorState message={loadError} onRetry={() => setRevision((value) => value + 1)} />}
      {!loadError && events === null && <LoadingState label="Memuat kegiatan..." />}
      {!loadError && events !== null && events.length === 0 && (
        <Card className="admin-empty-card">
          <EmptyState
            title="Belum ada kegiatan"
            description={facilities.length > 0
              ? 'Tambahkan kegiatan agar informasi publiknya tampil pada bagian Kegiatan Terdekat di beranda.'
              : 'Belum ada fasilitas aktif dalam cakupan Anda untuk dikaitkan dengan kegiatan.'}
            action={facilities.length > 0
              ? <Button onClick={openCreateDialog}>Tambah kegiatan</Button>
              : undefined}
          />
        </Card>
      )}
      {!loadError && events !== null && events.length > 0 && (
        <div className="admin-campus-event-list">
          {events.map((campusEvent) => (
            <Card className="admin-campus-event-card" key={campusEvent.id}>
              <div className="admin-campus-event-card__content">
                <div className="admin-closure-card__heading">
                  <div>
                    <p className="eyebrow">{campusEvent.facility_name}</p>
                    <h2>{campusEvent.title}</h2>
                  </div>
                  {campusEvent.cancelled_at
                    ? <StatusIndicator tone="neutral" label="Dibatalkan" />
                    : <StatusIndicator tone="success" label="Dipublikasikan" />}
                </div>
                <p className="admin-closure-card__schedule">{formatClosureInterval(campusEvent.starts_at, campusEvent.ends_at)} WIB</p>
                {campusEvent.description && <p className="admin-campus-event-card__description">{campusEvent.description}</p>}
              </div>
              {campusEvent.cancelled_at
                ? null
                : <Button variant="outline" onClick={() => { setActionError(null); setCancelTarget(campusEvent); }} disabled={busy}>Batalkan kegiatan</Button>}
            </Card>
          ))}
        </div>
      )}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Tambah kegiatan">
        <form onSubmit={handleCreate}>
          <Select
            label="Fasilitas"
            value={facilityId}
            onChange={(event) => setFacilityId(event.target.value)}
            required
          >
            <option value="">Pilih fasilitas</option>
            {facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name}</option>)}
          </Select>
          <Input
            label="Nama kegiatan"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={150}
            minLength={3}
            required
          />
          <Textarea
            label="Deskripsi"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            helperText="Informasi ini dapat dilihat publik. Jangan cantumkan data pribadi."
            maxLength={1000}
            rows={4}
          />
          <Input
            label="Mulai"
            type="datetime-local"
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
            min={minDateTime}
            required
          />
          <Input
            label="Selesai"
            type="datetime-local"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
            min={startsAt || minDateTime}
            required
          />
          {formError && <p className="admin-page__message" role="alert">{formError}</p>}
          <div className="dialog__actions">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={busy}>Batal</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Publikasikan kegiatan'}</Button>
          </div>
        </form>
      </Dialog>
      <Dialog open={cancelTarget !== null} onClose={() => setCancelTarget(null)} title="Batalkan kegiatan?">
        {cancelTarget && (
          <>
            <p>Kegiatan “{cancelTarget.title}” tidak akan lagi ditampilkan pada beranda publik.</p>
            <div className="dialog__actions">
              <Button type="button" variant="outline" onClick={() => setCancelTarget(null)} disabled={busy}>Kembali</Button>
              <Button type="button" onClick={() => void handleCancel()} disabled={busy}>
                {busy ? 'Memproses...' : 'Batalkan kegiatan'}
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </AdminPageFrame>
  );
}
