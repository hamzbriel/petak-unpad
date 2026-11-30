import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import approvedIcon from '../assets/icons/sprint-6-notification-approved.svg';
import completedIcon from '../assets/icons/sprint-6-notification-completed.svg';
import backIcon from '../assets/icons/sprint-6-notification-back.svg';
import pendingIcon from '../assets/icons/sprint-6-notification-pending.svg';
import rejectedIcon from '../assets/icons/sprint-6-notification-rejected.svg';
import { EmptyState, ErrorState, LoadingState } from '../components/ui';
import { useAuth } from '../features/auth/authContext';
import { formatJakartaDate, formatJakartaTime } from '../lib/jakartaTime';
import { ApiError, fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../lib/api';
import type { BookingStatus, UserNotification } from '../types/api';
import '../features/notifications/notifications.css';

const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Pengajuan terkirim',
  APPROVED: 'Pengajuan disetujui',
  REJECTED: 'Pengajuan ditolak',
  CANCELLED: 'Pengajuan dibatalkan',
  COMPLETED: 'Kegiatan selesai',
};

const STATUS_ICONS: Record<BookingStatus, string> = {
  PENDING: pendingIcon,
  APPROVED: approvedIcon,
  REJECTED: rejectedIcon,
  CANCELLED: rejectedIcon,
  COMPLETED: completedIcon,
};

function jakartaDateKey(value: string): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

const TODAY_KEY = jakartaDateKey(new Date().toISOString());

function NotificationCard({
  notification,
  onOpen,
}: {
  notification: UserNotification;
  onOpen: (notification: UserNotification) => void;
}) {
  const { data } = notification;

  return (
    <button
      className={`notification-card${notification.read_at === null ? ' notification-card--unread' : ''}`}
      type="button"
      onClick={() => onOpen(notification)}
      aria-label={`${STATUS_LABELS[data.status]}: ${data.title}. Buka detail peminjaman.`}
    >
      <span className={`notification-card__icon notification-card__icon--${data.status.toLowerCase()}`}>
        <img src={STATUS_ICONS[data.status]} alt="" />
      </span>
      <span className="notification-card__content">
        <span className="notification-card__heading">
          <strong>{STATUS_LABELS[data.status]}</strong>
          {notification.read_at === null && <span className="notification-card__unread-dot" aria-label="Belum dibaca" />}
        </span>
        <span className="notification-card__message">{data.message}</span>
        {data.reason && <span className="notification-card__reason">Alasan: {data.reason}</span>}
        <span className="notification-card__meta">
          <time dateTime={notification.created_at}>{formatJakartaDate(notification.created_at, {
            day: 'numeric',
            month: 'short',
          })} · {formatJakartaTime(notification.created_at)}</time>
          <span aria-hidden="true">·</span>
          <span>{data.ticket_number}</span>
        </span>
      </span>
    </button>
  );
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const loadNotifications = () => {
      void fetchNotifications({ per_page: 50 })
        .then((response) => {
          if (active) {
            setNotifications(response.data);
            setUnreadCount(response.meta.unread_count);
            setError(null);
          }
        })
        .catch(() => {
          if (active) {
            setError('Notifikasi tidak dapat dimuat. Periksa koneksi lalu coba lagi.');
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    };

    loadNotifications();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadNotifications();
      }
    }, 30_000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [revision]);

  function retry() {
    setLoading(true);
    setRevision((value) => value + 1);
  }

  async function handleOpen(notification: UserNotification) {
    if (notification.read_at === null) {
      try {
        const response = await markNotificationRead(notification.id);
        setNotifications((current) => current.map((item) => item.id === notification.id
          ? { ...item, read_at: response.data.read_at }
          : item));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (cause) {
        setActionError(cause instanceof ApiError && cause.status === 404
          ? 'Notifikasi sudah tidak tersedia.'
          : 'Status notifikasi gagal diperbarui.');
        return;
      }
    }

    navigate(`/app/bookings/${encodeURIComponent(notification.data.booking_id)}${
      notification.data.status === 'APPROVED' ? '/ticket' : ''
    }`);
  }

  async function handleMarkAllRead() {
    if (busy || unreadCount === 0) {
      return;
    }

    setBusy(true);
    setActionError(null);
    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      setActionError('Semua notifikasi belum dapat ditandai dibaca.');
    } finally {
      setBusy(false);
    }
  }

  const today = notifications.filter((notification) => jakartaDateKey(notification.created_at) === TODAY_KEY);
  const earlier = notifications.filter((notification) => jakartaDateKey(notification.created_at) !== TODAY_KEY);

  return (
    <div className="notifications-page">
      <header className="notifications-page__header">
        <Link className="notifications-page__back" to="/app" aria-label="Kembali ke beranda">
          <img src={backIcon} alt="" />
        </Link>
        <h1>Notifikasi</h1>
        <button
          className="notifications-page__mark-all"
          type="button"
          onClick={() => void handleMarkAllRead()}
          disabled={busy || unreadCount === 0}
        >
          {busy ? 'Menyimpan...' : 'Tandai dibaca'}
        </button>
      </header>

      {actionError && <p className="notifications-page__message" role="alert">{actionError}</p>}
      {loading && <LoadingState label="Memuat notifikasi..." />}
      {error && !loading && <ErrorState message={error} onRetry={retry} />}
      {!loading && !error && notifications.length === 0 && (
        <EmptyState title="Belum ada notifikasi" description="Pembaruan pengajuan akan muncul di sini." />
      )}
      {!loading && !error && notifications.length > 0 && (
        <div className="notifications-page__groups">
          {today.length > 0 && (
            <section aria-labelledby="notifications-today">
              <h2 id="notifications-today">Hari ini</h2>
              <div className="notification-list">
                {today.map((notification) => (
                  <NotificationCard key={notification.id} notification={notification} onOpen={handleOpen} />
                ))}
              </div>
            </section>
          )}
          {earlier.length > 0 && (
            <section aria-labelledby="notifications-earlier">
              <h2 id="notifications-earlier">Sebelumnya</h2>
              <div className="notification-list">
                {earlier.map((notification) => (
                  <NotificationCard key={notification.id} notification={notification} onOpen={handleOpen} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {user && unreadCount > 0 && (
        <p className="notifications-page__count" aria-live="polite">
          {unreadCount} notifikasi belum dibaca
        </p>
      )}
    </div>
  );
}
