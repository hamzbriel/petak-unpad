// Run with Node 22.19+ from frontend: node --test tests/demo.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

// Each page load gets a fresh module graph and the same tab's session storage.
function visit(step, storage = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { step, storage } });
    worker.once('error', reject);
    worker.once('message', resolve);
  });
}

if (isMainThread) {
  test('demo data follows role switches, never uses HTTP, and clears on exit', async () => {
    const created = await visit('submit', { 'petak.demo.role': 'USER' });
    const approved = await visit('review', created);
    assert.deepEqual(await visit('ticket', approved), {});
  });
} else {
  const { step, storage } = workerData;
  globalThis.sessionStorage = {
    getItem: key => storage[key] ?? null,
    setItem: (key, value) => { storage[key] = value; },
    removeItem: key => { delete storage[key]; },
  };
  let requests = 0;
  globalThis.fetch = () => { requests++; throw new Error('Unexpected network request'); };
  globalThis.window = { location: { origin: 'https://example.test', replace() {} }, addEventListener() {} };
  const api = await import('../src/lib/api.ts');
  const { enterDemo } = await import('../src/features/demo/session.ts');
  const role = step === 'review' ? 'SARPRAS_ADMIN' : 'USER';
  const user = await api.fetchCurrentUser();
  assert.equal(user.role, role);
  assert.equal(user.display_name, role === 'USER' ? 'Username Demo' : 'Admin Demo');
  if (role === 'USER') assert.equal(user.email, 'username.demo@example.test');
  const facility_id = (await api.fetchFacilities()).data[0].id;
  const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const starts_at = date + 'T02:00:00Z';
  const ends_at = date + 'T04:00:00Z';
  const range = { facility_id, start_at: starts_at, end_at: ends_at };
  if (step === 'submit') {
    await assert.rejects(api.fetchAdminOverview());
    const form = new FormData();
    const fields = { facility_id, title: 'Demo Test', organizer: 'Demo', participants: '12',
      pic_name: 'Demo', pic_campus_id: '1234', starts_at, ends_at };
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    for (const [key, bad, expected] of [
      ['participants', '1.5', /bilangan bulat/],
      ['participants', '0', /minimal 1/],
      ['participants', '351', /maksimal 350/],
      ['starts_at', '2020-01-01T02:00:00Z', /belum lewat/],
      ['starts_at', date + 'T02:07:00Z', /15 menit/],
      ['ends_at', starts_at, /setelah waktu mulai/],
      ['ends_at', date + 'T16:00:00Z', /22:00/],
      ['ends_at', new Date(Date.parse(ends_at) + 7 * 86400000).toISOString(), /7 hari/],
    ]) {
      form.set(key, bad);
      await assert.rejects(api.createBooking(form, 'invalid'), expected);
      form.set(key, fields[key]);
    }
    assert.equal((await api.fetchBookings()).data.length, 3);
    assert.equal((await api.fetchRecommendations({ ...range, participants: 350 })).data.length, 1);
    assert.equal((await api.fetchRecommendations({ ...range, participants: 350, start_at: date + 'T16:00:00Z', end_at: date + 'T17:00:00Z' })).data.length, 0);
    assert.equal((await api.createBooking(form, 'test')).data.status, 'PENDING');
    assert.equal((await api.fetchCalendar(range)).data.length, 0);
    enterDemo('SARPRAS_ADMIN');
  } else if (step === 'review') {
    const [b, other] = (await api.fetchAdminBookings({ status: 'PENDING' })).data;
    assert.equal(b.title, 'Demo Test');
    assert.equal(b.submitter.name, 'Username Demo');
    assert.equal(b.pic_name, 'Demo');
    assert.equal(other.pic_name, 'Username Demo');
    assert.equal((await api.previewAdminBookingDocument(b.id)).type, 'application/pdf');
    await api.approveAdminBooking(b.id);
    await api.rejectAdminBooking(other.id, 'Jadwal tidak sesuai');
    await assert.rejects(api.createAdminClosure({ facility_id, starts_at, ends_at, reason: 'Conflict' }), /bentrok/);
    await assert.rejects(api.createAdminClosure({ facility_id, starts_at: ends_at, ends_at: starts_at, reason: 'Perawatan rutin' }), /setelah waktu mulai/);
    const event = await api.createAdminCampusEvent({ facility_id, starts_at, ends_at, title: 'Demo' });
    await api.cancelAdminCampusEvent(event.data.id);
    const closure = await api.createAdminClosure({ facility_id: other.facility_id, starts_at: other.starts_at, ends_at: other.ends_at, reason: 'Perawatan' });
    await api.cancelAdminClosure(closure.data.id);
    enterDemo('USER');
  } else {
    const b = (await api.fetchBookings()).data[0];
    assert.equal(b.status, 'APPROVED');
    assert.equal((await api.fetchCalendar(range)).data.length, 1);
    const ticket = await api.downloadBookingTicketPdf(b.id);
    assert.equal(await ticket.slice(0, 5).text(), '%PDF-');
    await api.cancelBooking(b.id);
    await assert.rejects(api.downloadBookingTicketPdf(b.id));
    await api.markAllNotificationsRead();
    assert.equal((await api.fetchNotifications()).meta.unread_count, 0);
    await api.logoutUser();
  }
  assert.equal(requests, 0);
  parentPort.postMessage(storage);
}
