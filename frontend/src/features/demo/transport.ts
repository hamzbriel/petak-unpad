import { ApiError } from '../../lib/api.ts';
import { participantError, scheduleLimits } from '../bookings/validation.ts';
import type { AdminBookingDetail, AdminCampusEvent, BookingStatus, Facility, FacilityClosure, UserNotification } from '../../types/api.ts';
import { dataKey, demoRole, demoUserName } from './session.ts';

const now = () => new Date().toISOString();
const day = (offset: number, hour = 9) => {
  const date = new Date(Date.now() + 7 * 3600000);
  date.setUTCDate(date.getUTCDate() + offset);
  date.setUTCHours(hour - 7, 0, 0, 0);
  return date.toISOString();
};

const faculties = ['Umum', 'FMIPA', 'Fikom'].map((name, i) => ({
  id: 'faculty-' + i, name, code: name.toUpperCase(), color: ['#FDB913', '#00B26B', '#EA8C29'][i],
  secondary_color: '#151515', sort_order: i, is_active: true, facilities_count: 1,
}));
const facilities: Facility[] = ['Auditorium Bale Santika', 'Lapang Basket MIPA', 'Studio Komunikasi'].map((name, i) => ({
  id: 'demo-room-' + i, name, slug: 'room-' + i, kind: ['Auditorium', 'Lapangan', 'Studio'][i],
  description: ['Ruang seminar dan pertunjukan dengan panggung serta layar proyeksi.', 'Lapangan terbuka untuk latihan dan pertandingan basket.', 'Studio untuk lokakarya produksi audio dan video.'][i],
  capacity: [350, 80, 30][i], condition: 'Baik', status: 'ACTIVE', bookable: true,
  opens_at: '07:00', closes_at: '22:00', lead_hours: 0, horizon_days: 90, max_duration_minutes: 10080,
  faculty_id: faculties[i].id, faculty: faculties[i], location_id: 'site-' + i,
  location: { id: 'site-' + i, name, address: 'Kampus Jatinangor', building: faculties[i].name,
    is_active: true, facilities_count: 1, latitude: [-6.9241, -6.9252, -6.9257][i], longitude: [107.773, 107.774, 107.775][i] },
  amenities: [['Proyektor', 'Mikrofon', 'AC'], ['Ring basket', 'Tribun'], ['Mikrofon', 'Kamera', 'AC']][i]
    .map(label => ({ id: label, key: label, label })),
  images: i === 0 ? [{ id: 'auditorium', facility_id: 'demo-room-0', path: 'auditorium', is_primary: true, sort_order: 0 }] : [],
}));

const student = { id: 1, name: demoUserName };
const sample = (i: number, title: string, status: BookingStatus, offset: number): AdminBookingDetail => ({
  id: 'demo-' + i, ticket_number: 'DEMO-00' + i, title, status,
  facility_id: facilities[i].id, facility_name: facilities[i].name,
  organizer: 'Komunitas Mahasiswa', pic_name: student.name, pic_campus_id: 'DEMO001',
  participants: [150, 40, 20][i], description: 'Kegiatan mahasiswa dalam simulasi PetaK.',
  starts_at: day(offset), ends_at: day(offset, 11), submitted_at: day(-2),
  document_name: 'Proposal-contoh.pdf', can_cancel: true, ticket_available: status === 'APPROVED',
  status_events: [{ from_status: null, to_status: 'PENDING', created_at: day(-2), reason: null }],
  submitter: student, reviewed_at: null, reviewed_by: null, rejection_reason: null,
});

function notification(booking: AdminBookingDetail, message: string): UserNotification {
  const { id, ticket_number, title, status, facility_name, rejection_reason } = booking;
  return { id: crypto.randomUUID(), type: 'booking', created_at: now(), read_at: null,
    data: { booking_id: id, ticket_number, title, status, facility_name, message, reason: rejection_reason } };
}

type State = {
  bookings: AdminBookingDetail[];
  events: AdminCampusEvent[];
  closures: FacilityClosure[];
  notifications: UserNotification[];
};

function load(): State {
  const saved = sessionStorage.getItem(dataKey);
  if (saved) {
    const state: State = JSON.parse(saved);
    // Keep existing demo bookings and any custom PIC when the demo account is renamed.
    for (const booking of state.bookings) {
      if (booking.submitter?.id !== student.id || booking.submitter.name === student.name) continue;
      if (booking.pic_name === booking.submitter.name) booking.pic_name = student.name;
      booking.submitter = student;
    }
    return state;
  }
  const approved = sample(1, 'Latihan basket bersama', 'APPROVED', 5);
  approved.reviewed_at = day(-1);
  approved.reviewed_by = 2;
  approved.status_events.push({ from_status: 'PENDING', to_status: 'APPROVED', created_at: day(-1), reason: null });
  const state: State = {
    bookings: [sample(0, 'Seminar karier alumni', 'PENDING', 3), sample(2, 'Lokakarya podcast', 'PENDING', 6), approved],
    notifications: [notification(approved, 'Pengajuan disetujui. E-ticket demo tersedia.')],
    events: [{ id: 'expo', title: 'Pameran karya mahasiswa', description: 'Kenali karya komunitas kampus.',
      facility_id: facilities[0].id, facility_name: facilities[0].name, starts_at: day(8), ends_at: day(8, 16), cancelled_at: null }],
    closures: [{ id: 'maintenance', facility_id: facilities[2].id, facility_name: facilities[2].name,
      starts_at: day(4), ends_at: day(4, 18), reason: 'Perawatan peralatan studio', cancelled_at: null }],
  };
  save(state);
  return state;
}

function save(state: State) {
  sessionStorage.setItem(dataKey, JSON.stringify(state));
}

function find<T extends { id: string }>(items: T[], id: string) {
  const item = items.find(item => item.id === id);
  if (!item) throw new Error('Data demo tidak ditemukan.');
  return item;
}

type Range = { starts_at: string; ends_at: string; facility_id: string };
function blocks(state: State) {
  return [
    ...state.bookings.filter(b => b.status === 'APPROVED').map(b => ({ ...b, type: 'BOOKING', label: 'Tidak tersedia' })),
    ...state.closures.filter(c => !c.cancelled_at).map(c => ({ ...c, type: 'CLOSURE', label: 'Ditutup' })),
  ].map(({ id, starts_at, ends_at, facility_id, facility_name, type, label }) =>
    ({ id, starts_at, ends_at, facility_id, facility_name, type, label }));
}

function overlaps(a: Range, b: Range) {
  return (!b.facility_id || a.facility_id === b.facility_id)
    && Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(a.ends_at) > Date.parse(b.starts_at);
}

function read(state: State, path: string, q: URLSearchParams) {
  const start_at = q.get('start_at') || '';
  const end_at = q.get('end_at') || '';
  const range = { starts_at: start_at, ends_at: end_at, facility_id: q.get('facility_id') || '' };
  const meta = { start_at, end_at, timezone: 'Asia/Jakarta' };
  const busy = blocks(state).filter(b => overlaps(b, range));
  const pending = (facility_id: string) => state.bookings.filter(b => b.status === 'PENDING' && overlaps(b, { ...range, facility_id })).length;
  const list = <T,>(data: T[]) => {
    const per_page = Number(q.get('per_page')) || 20;
    const current_page = Number(q.get('page')) || 1;
    return { data: data.slice((current_page - 1) * per_page, current_page * per_page), meta: { current_page, per_page, total: data.length } };
  };
  const admin = demoRole === 'SARPRAS_ADMIN';
  switch (path) {
    case '/me': return { data: { id: admin ? 2 : 1, role: demoRole, avatar_url: null,
      display_name: admin ? 'Admin Demo' : student.name, email: admin ? 'admin@example.test' : 'username.demo@example.test' } };
    case '/faculties': return { data: faculties };
    case '/locations': return { data: facilities.map(f => f.location) };
    case '/facilities':
    case '/recommendations': {
      const participants = Number(q.get('participants') || q.get('capacity_min'));
      const filtered = facilities.filter(f =>
        (!q.get('faculty_id') || f.faculty_id === q.get('faculty_id')) &&
        (!q.get('location_id') || f.location_id === q.get('location_id')) &&
        [f.name, f.description, f.kind, f.location?.address, f.faculty?.name].join(' ').toLowerCase().includes((q.get('search') || '').toLowerCase()) &&
        f.capacity >= participants);
      if (path === '/facilities') return list(filtered);
      const data = filtered.filter(f =>
        !busy.some(b => b.facility_id === f.id) &&
        !Object.keys(scheduleLimits(f, Date.parse(start_at), Date.parse(end_at))).length
      ).map(f => ({
        ...f, pending_count: pending(f.id), matched_amenity_count: f.amenities.filter(a => q.getAll('amenity_ids[]').includes(a.id)).length,
      })).sort((a,b) => b.matched_amenity_count - a.matched_amenity_count || a.capacity - b.capacity);
      return { data, meta: { ...meta, participants, result_count: data.length } };
    }
    case '/calendar': return { data: busy, meta };
    case '/bookings':
    case '/admin/bookings': return list(state.bookings.filter(b => (!q.get('status') || b.status === q.get('status')) &&
      (!range.facility_id || b.facility_id === range.facility_id)));
    case '/admin/overview': {
      const count = (status: BookingStatus) => state.bookings.filter(b => b.status === status).length;
      return { data: { pending: count('PENDING'), approved: count('APPROVED'), rejected: count('REJECTED'),
        active_closures: state.closures.filter(c => !c.cancelled_at).length } };
    }
    case '/admin/closures': return list(state.closures);
    case '/admin/events': return { data: state.events, meta: { facilities, total: state.events.length } };
    case '/events': return list(state.events.filter(e => !e.cancelled_at && Date.parse(e.ends_at) > Date.now()));
    case '/notifications': {
      const result = list(state.notifications);
      return { ...result, meta: { ...result.meta, unread_count: state.notifications.filter(n => !n.read_at).length } };
    }
  }
  const [, resource, id, action] = path.replace(/^\/admin\//, '/').split('/');
  if (resource === 'bookings' && !action) return { data: find(state.bookings, id) };
  if (resource === 'facilities') {
    const f = find(facilities, id);
    if (!action) return { data: f };
    if (action === 'availability') return { data: {
      facility_id: id, facility_name: f.name, timezone: meta.timezone, range: meta,
      operating_hours: { opens_at: f.opens_at, closes_at: f.closes_at },
      blocked_intervals: busy.filter(b => b.facility_id === id), pending_count: pending(id),
    } };
  }
  throw new Error('Layanan ini tidak tersedia dalam demo.');
}

function mutate(state: State, path: string, body: RequestInit['body']) {
  const data = body instanceof FormData ? Object.fromEntries(body) : JSON.parse(String(body || '{}'));
  const at = now();
  const [, resource, id, action] = path.replace(/^\/admin\//, '/').split('/');
  const ensureFree = (range: Range) => {
    if (blocks(state).some(b => overlaps(b, range))) {
      throw new ApiError('Jadwal bentrok dengan peminjaman yang disetujui atau penutupan lain. Pilih waktu lain.', 409, 'BOOKING_CONFLICT');
    }
  };
  if (path === '/bookings') {
    const f = find(facilities, data.facility_id);
    const booking: AdminBookingDetail = {
      ...sample(0, data.title, 'PENDING', 1), id: crypto.randomUUID(),
      ticket_number: 'DEMO-' + String(state.bookings.length + 1).padStart(3, '0'),
      facility_id: f.id, facility_name: f.name, organizer: data.organizer,
      participants: Number(data.participants), description: data.description,
      pic_name: data.pic_name, pic_campus_id: data.pic_campus_id,
      starts_at: data.starts_at, ends_at: data.ends_at, submitted_at: at,
      status_events: [{ from_status: null, to_status: 'PENDING', created_at: at, reason: null }],
    };
    const start = Date.parse(booking.starts_at);
    const end = Date.parse(booking.ends_at);
    const issue = participantError(booking.participants, f.capacity) ||
      Object.values(scheduleLimits(f, start, end))[0];
    if (issue) throw new ApiError(issue, 422);
    if (!(end > start)) throw new ApiError('Waktu selesai harus setelah waktu mulai.', 422);
    if (end - start > 7 * 86400000) throw new ApiError('Durasi peminjaman maksimal 7 hari.', 422);
    ensureFree(booking);
    state.bookings.unshift(booking);
    state.notifications.unshift(notification(booking, 'Pengajuan demo menunggu tinjauan admin.'));
    return booking;
  }
  if (resource === 'bookings') {
    const b = find(state.bookings, id);
    const from_status = b.status;
    if (path.startsWith('/admin/') && from_status === 'PENDING' && (action === 'approve' || action === 'reject')) {
      if (action === 'approve') ensureFree(b);
      b.status = action === 'approve' ? 'APPROVED' : 'REJECTED';
      b.reviewed_at = at;
      b.reviewed_by = 2;
      b.rejection_reason = data.reason || null;
    } else if (action === 'cancel' && b.can_cancel) {
      b.status = 'CANCELLED';
    } else throw new Error('Status pengajuan sudah berubah.');
    b.ticket_available = b.can_cancel = b.status === 'APPROVED';
    b.status_events.push({ from_status, to_status: b.status, created_at: at, reason: data.reason || null });
    state.notifications.unshift(notification(b, b.ticket_available ? 'Pengajuan disetujui. E-ticket demo tersedia.'
      : b.status === 'REJECTED' ? 'Pengajuan ditolak.' : 'Pengajuan dibatalkan.'));
    return b;
  }
  if (resource === 'notifications') {
    if (id === 'read-all') {
      state.notifications.forEach(n => { n.read_at ??= at; });
      return { unread_count: 0 };
    }
    const n = find(state.notifications, id);
    n.read_at = at;
    return n;
  }
  if (path.startsWith('/admin/') && (resource === 'events' || resource === 'closures')) {
    const items = resource === 'events' ? state.events : state.closures;
    if (action === 'cancel') {
      const item = find<AdminCampusEvent | FacilityClosure>(items, id);
      item.cancelled_at = at;
      return item;
    }
    const item = { ...data, id: crypto.randomUUID(), cancelled_at: null, facility_name: find(facilities, data.facility_id).name };
    if (!(Date.parse(item.ends_at) > Date.parse(item.starts_at))) {
      throw new ApiError('Waktu selesai harus setelah waktu mulai.', 422);
    }
    if (resource === 'closures') ensureFree(item);
    items.unshift(item);
    return item;
  }
  throw new Error('Tindakan ini tidak tersedia dalam demo.');
}

export function demoRequest(path: string, options: RequestInit = {}) {
  const url = new URL(path, 'https://demo.invalid');
  if (!demoRole || (url.pathname.startsWith('/admin/') && demoRole !== 'SARPRAS_ADMIN')) {
    throw new Error('Akses demo ditolak.');
  }
  const state = load();
  if (!options.method || options.method === 'GET') return read(state, url.pathname, url.searchParams);
  const data = mutate(state, url.pathname, options.body);
  save(state);
  return { data };
}

export async function demoPdf(path: string) {
  if (!demoRole || (path.startsWith('/admin/') && demoRole !== 'SARPRAS_ADMIN')) throw new Error('Akses demo ditolak.');
  const booking = find(load().bookings, path.split('/bookings/')[1]?.split('/')[0]);
  const ticket = path.endsWith('/ticket.pdf');
  if (ticket && !booking.ticket_available) throw new Error('Tiket belum tersedia.');
  const { makeDemoPdf } = await import('./pdf.ts');
  return makeDemoPdf(booking, ticket);
}
