import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import type { Booking } from '../../types/api';

export function demoQr(number: string) {
  return QRCode.toDataURL('SIMULASI PETAK - TIDAK BERLAKU - ' + number);
}

export async function makeDemoPdf(b: Booking, ticket: boolean) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([520, 640]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = (value: string, y: number, size = 13, strong = false) => {
    const font = strong ? bold : regular;
    const line = value.replace(/[^ -~]/g, ' ').slice(0, 85);
    page.drawText(line, { x: 36, y, font, size: Math.min(size, 448 * size / (font.widthOfTextAtSize(line, size) || 1)) });
  };
  page.drawRectangle({ x: 0, y: 550, width: 520, height: 90, color: rgb(1, .68, .15) });
  text('PetaK   /   DEMO', 603, 13, true);
  text(ticket ? 'E-Ticket Simulasi' : 'Proposal Kegiatan Contoh', 568, 23, true);
  text(b.title, 498, 20, true);
  text(b.facility_name, 465, 16);
  const format = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });
  text([b.starts_at, b.ends_at].map(t => format.format(new Date(t))).join(' - ') + ' WIB', 438);
  text(b.organizer + '  /  ' + b.participants + ' peserta', 388);
  text('Penanggung jawab: ' + b.pic_name, 362);
  text(b.ticket_number, 315, 16, true);
  if (ticket) {
    const code = await demoQr(b.ticket_number);
    page.drawImage(await pdf.embedPng(code), { x: 30, y: 103, width: 176, height: 176 });
  } else {
    text('Tujuan kegiatan', 258, 14, true);
    text(b.description || 'Simulasi peminjaman fasilitas kampus.', 232);
    text('Dokumen contoh dibuat otomatis untuk latihan peninjauan.', 194);
  }
  text('SIMULASI   /   Tidak berlaku untuk peminjaman atau akses fasilitas.', 50, 12, true);
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
}
