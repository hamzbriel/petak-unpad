import type { Facility } from '../../types/api';

export function participantError(count: number, capacity: number) {
  if (!Number.isInteger(count)) return 'Jumlah peserta harus berupa bilangan bulat.';
  if (count < 1) return 'Jumlah peserta minimal 1 orang.';
  if (count > capacity) return `Kapasitas fasilitas maksimal ${capacity} orang.`;
}

export function scheduleLimits(facility: Facility, start: number, end: number, now = Date.now()) {
  const errors: { start_date?: string; starts_at?: string; ends_at?: string } = {};
  const lead = facility.lead_hours ?? 24;
  const horizon = facility.horizon_days ?? 90;
  const open = facility.opens_at?.slice(0, 5) ?? '07:00';
  const close = facility.closes_at?.slice(0, 5) ?? '22:00';
  const clock = (ms: number) => new Date(ms + 7 * 3600000).toISOString().slice(11, 16);

  if (Number.isFinite(start)) {
    if (start <= now) errors.start_date = 'Pilih tanggal dan waktu mulai yang belum lewat (WIB).';
    else if (start < now + lead * 3600000) errors.start_date = `Ajukan peminjaman minimal ${lead} jam sebelum waktu mulai.`;
    else if (start > now + horizon * 86400000) errors.start_date = `Pilih waktu mulai maksimal ${horizon} hari dari sekarang.`;

    if (start % 900000 !== 0) errors.starts_at = 'Waktu mulai harus mengikuti kelipatan 15 menit.';
    else if (clock(start) < open || clock(start) >= close) errors.starts_at = `Waktu mulai harus antara ${open} dan sebelum ${close} WIB.`;
  }
  if (Number.isFinite(end) && (clock(end) <= open || clock(end) > close)) {
    errors.ends_at = `Waktu selesai harus setelah ${open} dan paling lambat ${close} WIB.`;
  }
  return errors;
}
