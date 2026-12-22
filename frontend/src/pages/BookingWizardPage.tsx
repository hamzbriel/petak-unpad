import { participantError, scheduleLimits } from '../features/bookings/validation';
import { demoRole, demoUserName } from '../features/demo/session';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, ErrorState, Input, LoadingState, Select, Textarea } from '../components/ui';
import { createBooking, fetchAvailability, fetchFacilities, ApiError } from '../lib/api';
import {
  addCalendarDays,
  formatDateKeyRange,
  formatJakartaDateTimeRange,
  jakartaDateTimeToUtc,
  jakartaTodayKey,
} from '../lib/jakartaTime';
import type { AvailabilityInterval, Facility } from '../types/api';
import '../features/bookings/bookings.css';

type BookingForm = {
  facility_id: string;
  title: string;
  organizer: string;
  pic_name: string;
  pic_campus_id: string;
  participants: string;
  description: string;
  start_date: string;
  end_date: string;
  starts_at: string;
  ends_at: string;
};

type BookingField = keyof BookingForm | 'document';
type FieldErrors = Partial<Record<BookingField, string>>;

const initialDate = jakartaTodayKey();

function isDateKey(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.toISOString().slice(0, 10) === value;
}

function initialForm(
  facilityId: string | null,
  startDate: string | null,
  endDate: string | null,
  date: string | null,
  startsAt: string | null,
  endsAt: string | null,
  participants: string | null,
): BookingForm {
  const defaultDate = isDateKey(date)
    ? date
    : addCalendarDays(initialDate, 2);
  const requestedStartDate = isDateKey(startDate)
    ? startDate
    : defaultDate;
  const requestedEndDate = isDateKey(endDate)
    ? endDate
    : requestedStartDate;
  const requestedStartsAt = startsAt && /^\d{2}:\d{2}$/.test(startsAt) ? startsAt : '09:00';
  const requestedEndsAt = endsAt && /^\d{2}:\d{2}$/.test(endsAt) ? endsAt : '10:00';
  const requestedParticipants = participants && /^\d+$/.test(participants) && Number(participants) > 0
    ? participants
    : '1';

  return {
    facility_id: facilityId ?? '',
    title: demoRole ? 'Lokakarya desain produk' : '',
    organizer: demoRole ? 'Komunitas Desain' : '',
    pic_name: demoRole ? demoUserName : '',
    pic_campus_id: demoRole ? 'DEMO001' : '',
    participants: requestedParticipants,
    description: '',
    start_date: requestedStartDate,
    end_date: requestedEndDate,
    starts_at: requestedStartsAt,
    ends_at: requestedEndsAt,
  };
}

function prettySize(size: number): string {
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDurationLimit(minutes: number): string {
  if (minutes % (24 * 60) === 0) {
    return `${minutes / (24 * 60)} hari`;
  }
  if (minutes % 60 === 0) {
    return `${minutes / 60} jam`;
  }

  return `${minutes} menit`;
}

function timeOverlaps(
  startsAt: string,
  endsAt: string,
  intervals: AvailabilityInterval[],
): boolean {
  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);

  return intervals.some((interval) => (
    start < Date.parse(interval.ends_at) && Date.parse(interval.starts_at) < end
  ));
}

export function BookingWizardPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => initialForm(
    searchParams.get('facility_id'),
    searchParams.get('start_date'),
    searchParams.get('end_date'),
    searchParams.get('date'),
    searchParams.get('starts_at'),
    searchParams.get('ends_at'),
    searchParams.get('participants'),
  ));
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [facilitiesError, setFacilitiesError] = useState<string | null>(null);
  const [loadingFacilities, setLoadingFacilities] = useState(true);
  const [step, setStep] = useState(1);
  const [document, setDocument] = useState<File | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [availabilityRevision, setAvailabilityRevision] = useState(0);
  const [availabilityResult, setAvailabilityResult] = useState<{
    key: string;
    data: { blocked_intervals: AvailabilityInterval[]; pending_count: number };
    error: string | null;
  } | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>({});
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyRequest = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadFacilities() {
      setLoadingFacilities(true);
      setFacilitiesError(null);

      try {
        const response = await fetchFacilities({ per_page: 100 });

        if (active) {
          setFacilities(response.data);
          setForm((current) => ({
            ...current,
            facility_id: response.data.some((facility) => facility.id === current.facility_id)
              ? current.facility_id
              : response.data[0]?.id ?? '',
          }));
        }
      } catch {
        if (active) {
          setFacilitiesError('Daftar fasilitas tidak dapat dimuat.');
        }
      } finally {
        if (active) {
          setLoadingFacilities(false);
        }
      }
    }

    void loadFacilities();

    return () => {
      active = false;
    };
  }, []);

  const selectedStartUtc = form.start_date && form.starts_at
    ? jakartaDateTimeToUtc(form.start_date, form.starts_at)
    : '';
  const selectedEndUtc = form.end_date && form.ends_at
    ? jakartaDateTimeToUtc(form.end_date, form.ends_at)
    : '';
  const hasValidScheduleRange = Boolean(
    selectedStartUtc
    && selectedEndUtc
    && Date.parse(selectedStartUtc) < Date.parse(selectedEndUtc),
  );
  const availabilityRange = useMemo(
    () => hasValidScheduleRange
      ? { startAt: selectedStartUtc, endAt: selectedEndUtc }
      : null,
    [hasValidScheduleRange, selectedEndUtc, selectedStartUtc],
  );
  const availabilityKey = `${form.facility_id}|${availabilityRange?.startAt ?? ''}|${availabilityRange?.endAt ?? ''}|${availabilityRevision}`;
  const currentAvailabilityResult = availabilityResult?.key === availabilityKey
    ? availabilityResult
    : null;
  const availability = currentAvailabilityResult?.data ?? null;
  const availabilityError = currentAvailabilityResult?.error ?? null;
  const loadingAvailability = Boolean(form.facility_id && availabilityRange) && currentAvailabilityResult === null;

  useEffect(() => {
    if (!form.facility_id || !availabilityRange) {
      return;
    }

    let active = true;

    void fetchAvailability(form.facility_id, availabilityRange.startAt, availabilityRange.endAt)
      .then((response) => {
        if (active) {
          setAvailabilityResult({ key: availabilityKey, data: response.data, error: null });
        }
      })
      .catch(() => {
        if (active) {
          setAvailabilityResult({
            key: availabilityKey,
            data: { blocked_intervals: [], pending_count: 0 },
            error: 'Ketersediaan jadwal tidak dapat dimuat.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [form.facility_id, availabilityRange, availabilityKey]);

  useEffect(() => {
    const refresh = () => {
      if (window.document.visibilityState === 'visible') {
        setAvailabilityRevision((value) => value + 1);
      }
    };
    const interval = window.setInterval(refresh, 30_000);

    window.addEventListener('focus', refresh);
    window.document.addEventListener('visibilitychange', refresh);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const facility = facilities.find((item) => item.id === form.facility_id);
  const intervals = availability?.blocked_intervals ?? [];
  const conflictsWithOccupancy = Boolean(
    availabilityRange && timeOverlaps(selectedStartUtc, selectedEndUtc, intervals),
  );
  const openingTime = facility?.opens_at?.slice(0, 5) ?? '07:00';
  const closingTime = facility?.closes_at?.slice(0, 5) ?? '22:00';
  const maxDurationMinutes = Math.min(facility?.max_duration_minutes ?? 10080, 10080);
  const bookingDate = form.start_date && form.end_date
    ? formatDateKeyRange(form.start_date, form.end_date)
    : 'Tanggal belum lengkap';

  function updateForm<K extends keyof BookingForm>(key: K, value: BookingForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setServerErrors((current) => {
      const next = { ...current, [key]: [] };

      if (key === 'facility_id' || key === 'start_date' || key === 'end_date' || key === 'starts_at' || key === 'ends_at') {
        next.facility_id = [];
        next.start_date = [];
        next.end_date = [];
        next.starts_at = [];
        next.ends_at = [];
      }

      return next;
    });
    setValidationMessage(null);
  }

  function validateActivity(): FieldErrors {
    const errors: FieldErrors = {};
    const participants = Number(form.participants);

    if (form.title.trim().length < 3 || form.title.trim().length > 150) {
      errors.title = 'Nama kegiatan harus terdiri dari 3–150 karakter.';
    }
    if (form.organizer.trim().length < 2 || form.organizer.trim().length > 150) {
      errors.organizer = 'Nama penyelenggara harus terdiri dari 2–150 karakter.';
    }
    if (form.pic_name.trim().length < 2 || form.pic_name.trim().length > 150) {
      errors.pic_name = 'Nama penanggung jawab harus terdiri dari 2–150 karakter.';
    }
    if (form.pic_campus_id.trim().length < 4 || form.pic_campus_id.trim().length > 32) {
      errors.pic_campus_id = 'NPM/NIP harus terdiri dari 4–32 karakter.';
    }
    const participantMessage = participantError(participants, facility?.capacity ?? Infinity);
    if (participantMessage) errors.participants = participantMessage;
    if (form.description.length > 3000) {
      errors.description = 'Deskripsi maksimal 3.000 karakter.';
    }

    return errors;
  }

  function validateSchedule(): FieldErrors {
    const errors: FieldErrors = {};
    const start = Date.parse(selectedStartUtc);
    const end = Date.parse(selectedEndUtc);
    const duration = (end - start) / 60_000;

    if (!form.start_date) {
      errors.start_date = 'Pilih tanggal mulai peminjaman.';
    }
    if (!form.end_date) {
      errors.end_date = 'Pilih tanggal selesai peminjaman.';
    } else if (form.start_date && form.end_date < form.start_date) {
      errors.end_date = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
    }
    if (facility) Object.assign(errors, scheduleLimits(facility, start, end));
    if (!form.starts_at) errors.starts_at = 'Pilih waktu mulai.';
    if (!form.ends_at) errors.ends_at = 'Pilih waktu selesai.';

    if (Number.isFinite(start) && Number.isFinite(end) && end <= start) {
      errors.ends_at = 'Waktu selesai harus setelah waktu mulai.';
    }
    if (Number.isFinite(duration) && duration > maxDurationMinutes) {
      errors.ends_at = `Durasi peminjaman maksimal ${formatDurationLimit(maxDurationMinutes)} sesuai ketentuan fasilitas.`;
    }
    if (conflictsWithOccupancy) {
      errors.starts_at = 'Jadwal ini bertabrakan dengan jadwal yang sudah terpakai.';
    }
    if (documentError) {
      errors.document = documentError;
    } else if (!demoRole && !document) {
      errors.document = 'Unggah satu dokumen PDF sebagai persyaratan.';
    }

    return errors;
  }

  const scheduleErrors = validateSchedule();
  const scheduleWithinRules = !scheduleErrors.start_date
    && !scheduleErrors.end_date
    && !scheduleErrors.starts_at
    && !scheduleErrors.ends_at;

  function moveToStep(nextStep: number) {
    setValidationMessage(null);
    setServerErrors({});

    if (nextStep === 2 && step === 1) {
      const errors = validateActivity();
      if (Object.keys(errors).length > 0) {
        setServerErrors(Object.fromEntries(
          Object.entries(errors).map(([field, message]) => [field, [message]]),
        ));
        setValidationMessage('Periksa kembali informasi kegiatan yang ditandai.');
        return;
      }
    }

    if (nextStep === 3) {
      const capacityError = validateActivity().participants;
      if (capacityError) {
        setValidationMessage(`${capacityError} Pilih fasilitas lain atau kembali untuk mengubah jumlah peserta.`);
        return;
      }
      const errors = validateSchedule();
      if (Object.keys(errors).length > 0) {
        setServerErrors(Object.fromEntries(
          Object.entries(errors).map(([field, message]) => [field, [message]]),
        ));
        setValidationMessage(Object.values(errors)[0]);
        return;
      }
      if (loadingAvailability || availabilityError) {
        setValidationMessage('Pastikan ketersediaan jadwal berhasil dimuat sebelum melanjutkan.');
        return;
      }
    }

    setStep(nextStep);
  }

  async function handleDocumentChange(file: File | undefined) {
    setDocumentError(null);
    setDocument(null);
    setServerErrors((current) => ({ ...current, document: [] }));

    if (!file) {
      return;
    }

    if (file.type !== 'application/pdf' || file.size > 10 * 1024 * 1024) {
      setDocumentError(file.size > 10 * 1024 * 1024
        ? 'Ukuran dokumen maksimal 10 MiB.'
        : 'Format dokumen harus PDF.');
      return;
    }

    const signature = await file.slice(0, 5).text();
    if (signature !== '%PDF-') {
      setDocumentError('Berkas tidak memiliki tanda tangan PDF yang valid.');
      return;
    }

    setDocument(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting || step !== 3) {
      return;
    }

    const errors = {
      ...validateActivity(),
      ...validateSchedule(),
    };

    if (Object.keys(errors).length > 0 || !facility || (!demoRole && !document)) {
      setServerErrors(Object.fromEntries(
        Object.entries(errors).map(([field, message]) => [field, [message]]),
      ));
      setStep(Object.keys(validateActivity()).length ? 1 : 2);
      setValidationMessage(Object.values(errors)[0] ?? 'Periksa kembali fasilitas dan dokumen.');
      return;
    }

    const signature = JSON.stringify({
      facility: form.facility_id,
      title: form.title,
      organizer: form.organizer,
      picName: form.pic_name,
      campusId: form.pic_campus_id,
      participants: form.participants,
      description: form.description,
      start_date: form.start_date,
      end_date: form.end_date,
      startsAt: form.starts_at,
      endsAt: form.ends_at,
      filename: document?.name,
      size: document?.size,
      modified: document?.lastModified,
    });
    if (idempotencyRequest.current?.signature !== signature) {
      idempotencyRequest.current = {
        signature,
        key: crypto.randomUUID(),
      };
    }

    const payload = new FormData();
    payload.set('facility_id', form.facility_id);
    payload.set('title', form.title.trim());
    payload.set('organizer', form.organizer.trim());
    payload.set('pic_name', form.pic_name.trim());
    payload.set('pic_campus_id', form.pic_campus_id.trim());
    payload.set('participants', form.participants);
    payload.set('description', form.description.trim());
    payload.set('starts_at', selectedStartUtc);
    payload.set('ends_at', selectedEndUtc);
    if (document && !demoRole) payload.set('document', document);

    setSubmitting(true);
    setValidationMessage(null);

    try {
      const response = await createBooking(payload, idempotencyRequest.current.key);
      navigate(`/app/bookings/${encodeURIComponent(response.data.id)}/submitted`, {
        state: { booking: response.data },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setServerErrors(error.fields);
        const fields = Object.keys(error.fields);
        if (fields.length) setStep(fields.some(field => ['title', 'organizer', 'pic_name', 'pic_campus_id', 'participants', 'description'].includes(field)) ? 1 : 2);
        setValidationMessage(error.fields[fields[0]]?.[0] ?? error.message);
        if (error.code === 'BOOKING_CONFLICT') {
          setAvailabilityRevision((value) => value + 1);
        }
        if (error.code === 'IDEMPOTENCY_MISMATCH') {
          idempotencyRequest.current = null;
        }
      } else {
        setValidationMessage('Pengajuan belum terkirim. Periksa koneksi lalu coba lagi; data formulir tetap tersimpan.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingFacilities) {
    return <LoadingState label="Memuat fasilitas..." />;
  }

  if (facilitiesError) {
    return <ErrorState message={facilitiesError} onRetry={() => window.location.reload()} />;
  }

  if (facilities.length === 0 || !facility) {
    return (
      <Card>
        <h1>Pengajuan peminjaman</h1>
        <p>Belum ada fasilitas aktif yang dapat dipinjam.</p>
        <Link className="button button--outline" to="/app/facilities">Kembali ke katalog</Link>
      </Card>
    );
  }

  const fieldError = (field: BookingField) => serverErrors[field]?.[0];

  return (
    <div className="booking-page">
      <header className="booking-page__header">
        <Link to="/app/calendar" className="booking-page__back">Kembali ke kalender</Link>
        <h1>{step === 3 ? 'Review pengajuan' : 'Peminjaman fasilitas'}</h1>
        <div className="booking-progress" aria-label={`Langkah ${step} dari 3`}>
          {[1, 2, 3].map((item) => (
            <span className={item <= step ? 'booking-progress__step booking-progress__step--active' : 'booking-progress__step'} key={item} />
          ))}
        </div>
        <p>Langkah {step} dari 3 · <strong>{['Info Kegiatan', 'Jadwal & Dokumen', 'Review'][step - 1]}</strong></p>
      </header>

      <form className={`booking-layout booking-layout--step-${step}`} onSubmit={handleSubmit} noValidate>
        <div className="booking-form">
          {step === 1 && (
            <section className="booking-step" aria-labelledby="booking-step-activity">
              <Card className="booking-facility-card">
                <div className="booking-facility-card__mark" aria-hidden="true">P</div>
                <div>
                  <h2>{facility.name}</h2>
                  <p>Kapasitas: {facility.capacity} orang · {facility.location?.name ?? 'Universitas Padjadjaran'}</p>
                </div>
              </Card>

              <h2 id="booking-step-activity" className="visually-hidden">Informasi kegiatan</h2>
              <Select
                label="Fasilitas"
                value={form.facility_id}
                onChange={(event) => updateForm('facility_id', event.target.value)}
              >
                {facilities.map((item) => (
                  <option key={item.id} value={item.id}>{item.name} · kapasitas {item.capacity}</option>
                ))}
              </Select>
              <Input
                label="Nama kegiatan"
                value={form.title}
                onChange={(event) => updateForm('title', event.target.value)}
                placeholder="Contoh: Workshop UI/UX Dasar"
                error={fieldError('title')}
                maxLength={150}
                required
              />
              <Input
                label="Nama penyelenggara"
                value={form.organizer}
                onChange={(event) => updateForm('organizer', event.target.value)}
                placeholder="Contoh: Himpunan mahasiswa"
                error={fieldError('organizer')}
                maxLength={150}
                required
              />
              <Input
                label="Nama penanggung jawab"
                value={form.pic_name}
                onChange={(event) => updateForm('pic_name', event.target.value)}
                placeholder="Nama lengkap penanggung jawab"
                error={fieldError('pic_name')}
                maxLength={150}
                required
              />
              <div className="booking-form__two-columns">
                <Input
                  label="NPM/NIP penanggung jawab"
                  value={form.pic_campus_id}
                  onChange={(event) => updateForm('pic_campus_id', event.target.value)}
                  placeholder="NPM/NIP"
                  error={fieldError('pic_campus_id')}
                  maxLength={32}
                  required
                />
                <Input
                  label="Jumlah peserta"
                  type="number"
                  min={1}
                  max={facility.capacity}
                  value={form.participants}
                  onChange={(event) => updateForm('participants', event.target.value)}
                  error={fieldError('participants')}
                  required
                />
              </div>
              <Textarea
                label="Deskripsi kegiatan"
                value={form.description}
                onChange={(event) => updateForm('description', event.target.value)}
                placeholder="Jelaskan tujuan dan rangkaian kegiatan."
                error={fieldError('description')}
                maxLength={3000}
                helperText="Maksimal 3.000 karakter."
              />
              <div className="booking-step__actions">
                <span />
                <Button type="button" onClick={() => moveToStep(2)}>Lanjutkan</Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="booking-step" aria-labelledby="booking-step-schedule">
              <h2 id="booking-step-schedule">Jadwal dan dokumen</h2>
              <div className="booking-form__two-columns">
                <Input
                  label="Tanggal mulai"
                  type="date"
                  value={form.start_date}
                  onChange={(event) => updateForm('start_date', event.target.value)}
                  error={fieldError('start_date')}
                  required
                />
                <Input
                  label="Tanggal selesai"
                  type="date"
                  min={form.start_date}
                  max={form.start_date ? addCalendarDays(form.start_date, 7) : undefined}
                  value={form.end_date}
                  onChange={(event) => updateForm('end_date', event.target.value)}
                  error={fieldError('end_date')}
                  helperText={`Maksimal peminjaman ${formatDurationLimit(maxDurationMinutes)}`}
                  required
                />
              </div>
              <Select
                label="Fasilitas"
                value={form.facility_id}
                onChange={(event) => updateForm('facility_id', event.target.value)}
              >
                {facilities.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
              <div className="booking-form__two-columns">
                <Input
                  label="Waktu mulai"
                  type="time"
                  step="900"
                  value={form.starts_at}
                  onChange={(event) => updateForm('starts_at', event.target.value)}
                  error={fieldError('starts_at')}
                  required
                />
                <Input
                  label="Waktu selesai"
                  type="time"
                  value={form.ends_at}
                  onChange={(event) => updateForm('ends_at', event.target.value)}
                  error={fieldError('ends_at')}
                  required
                />
              </div>

              <div className="booking-availability">
                <div className="booking-availability__heading">
                  <div>
                    <h3>Ketersediaan {facility.name}</h3>
                    <p>{bookingDate} · WIB · Operasional {openingTime}–{closingTime}</p>
                  </div>
                  <Button
                    variant="quiet"
                    type="button"
                    onClick={() => setAvailabilityRevision((value) => value + 1)}
                    disabled={loadingAvailability}
                  >
                    Perbarui
                  </Button>
                </div>

                {loadingAvailability && <LoadingState label="Memeriksa jadwal..." />}
                {!availabilityRange && (
                  <p className="booking-availability__hint" role="status">
                    Pilih tanggal dan waktu selesai setelah waktu mulai untuk memeriksa ketersediaan.
                  </p>
                )}
                {availabilityError && (
                  <ErrorState
                    message={availabilityError}
                    onRetry={() => setAvailabilityRevision((value) => value + 1)}
                  />
                )}
                {!loadingAvailability && !availabilityError && availabilityRange && (
                  <>
                    {conflictsWithOccupancy ? (
                      <div className="booking-alert booking-alert--danger" role="alert">
                        <strong>Jadwal bentrok.</strong>
                        <span>Fasilitas sudah memiliki jadwal yang disetujui atau penutupan pada waktu ini.</span>
                      </div>
                    ) : scheduleWithinRules ? (
                      <div className="booking-alert booking-alert--success" role="status">
                        Jadwal yang dipilih tidak bertabrakan dengan jadwal terkonfirmasi.
                      </div>
                    ) : (
                      <div className="booking-alert booking-alert--warning" role="status">
                        <strong>Jadwal belum sesuai ketentuan.</strong>
                        <span>Periksa rentang tanggal, jam operasional, dan batas durasi sebelum melanjutkan.</span>
                      </div>
                    )}
                    {availability?.pending_count ? (
                      <p className="booking-availability__pending">
                        Ada {availability.pending_count} pengajuan menunggu. Slot belum dijamin sampai disetujui.
                      </p>
                    ) : null}
                    {intervals.length > 0 && (
                      <ul className="booking-availability__intervals">
                        {intervals.map((interval) => (
                          <li key={`${interval.starts_at}-${interval.ends_at}`}>
                            <span>{interval.label}</span>
                            <strong>{formatJakartaDateTimeRange(interval.starts_at, interval.ends_at)}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>

              {demoRole ? (
                <p className="auth-notice">Proposal-contoh.pdf dilampirkan otomatis. Tidak perlu mengunggah dokumen pribadi.</p>
              ) : (
                <div className="booking-upload">
                  <label className="form-field" htmlFor="booking-document">
                    <span className="form-field__label">Unggah dokumen (proposal/surat izin kegiatan)</span>
                    <input
                      id="booking-document"
                      className="booking-upload__input"
                      type="file"
                      accept="application/pdf,.pdf"
                      aria-describedby="booking-document-help"
                      aria-invalid={Boolean(fieldError('document') ?? documentError)}
                      onChange={(event) => void handleDocumentChange(event.target.files?.[0])}
                    />
                  </label>
                  <p id="booking-document-help" className="field-helper">
                    PDF maksimal 10 MiB. Dokumen disimpan secara privat dan hanya dapat diakses pemiliknya.
                  </p>
                  {(fieldError('document') ?? documentError) && (
                    <p className="field-error" role="alert">{fieldError('document') ?? documentError}</p>
                  )}
                  {document && (
                    <div className="booking-upload__file">
                      <span className="booking-upload__file-mark" aria-hidden="true">PDF</span>
                      <span><strong>{document.name}</strong><small>{prettySize(document.size)} · Siap diunggah</small></span>
                      <Button
                        type="button"
                        variant="quiet"
                        aria-label="Hapus dokumen"
                        onClick={() => {
                          setDocument(null);
                          setDocumentError(null);
                        }}
                      >
                        Hapus
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="booking-step__actions">
                <Button variant="outline" type="button" onClick={() => moveToStep(1)}>Kembali</Button>
                <Button type="button" onClick={() => moveToStep(3)}>Lanjutkan</Button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="booking-step" aria-labelledby="booking-step-review">
              <h2 id="booking-step-review">Periksa pengajuanmu</h2>
              <Card className="booking-review__facility">
                <div>
                  <h3>{facility.name}</h3>
                  <p>Kapasitas {facility.capacity} orang</p>
                </div>
              </Card>
              <dl className="booking-review__details">
                <div><dt>Nama kegiatan</dt><dd>{form.title}</dd></div>
                <div><dt>Penyelenggara</dt><dd>{form.organizer}</dd></div>
                <div><dt>Tanggal</dt><dd>{formatDateKeyRange(form.start_date, form.end_date, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>
                <div><dt>Waktu</dt><dd>{form.starts_at}–{form.ends_at} WIB</dd></div>
                <div><dt>Penanggung jawab</dt><dd>{form.pic_name}<small>{form.pic_campus_id}</small></dd></div>
                <div><dt>Jumlah peserta</dt><dd>{form.participants} orang</dd></div>
                <div><dt>Dokumen</dt><dd>{demoRole ? 'Proposal-contoh.pdf' : document?.name ?? 'Belum ada dokumen'}</dd></div>
                {form.description && <div><dt>Deskripsi</dt><dd>{form.description}</dd></div>}
              </dl>
              <p className="booking-review__notice">
                Pengajuan akan berstatus Menunggu verifikasi. Jadwal baru terkonfirmasi setelah disetujui Tim Sarpras.
              </p>
              <div className="booking-step__actions">
                <Button variant="outline" type="button" onClick={() => moveToStep(2)} disabled={submitting}>
                  Kembali
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Mengirim pengajuan...' : 'Kirim pengajuan'}
                </Button>
              </div>
              {validationMessage && <p className="booking-form__message" role="alert">{validationMessage}</p>}
            </section>
          )}
        </div>

        {step < 3 && (
          <aside className="booking-summary">
            <Card>
              <h2>Ringkasan fasilitas</h2>
              <dl>
                <div><dt>Fasilitas</dt><dd>{facility.name}</dd></div>
                <div><dt>Kapasitas</dt><dd>{facility.capacity} orang</dd></div>
                {form.start_date && form.end_date && <div><dt>Tanggal</dt><dd>{formatDateKeyRange(form.start_date, form.end_date)}</dd></div>}
              </dl>
              <p>Waktu ditampilkan dalam WIB. Pengajuan belum menjamin jadwal sampai statusnya disetujui.</p>
            </Card>
          </aside>
        )}
      </form>

      {step < 3 && validationMessage && <p className="booking-form__message" role="alert">{validationMessage}</p>}
      {step === 3 && serverErrors['Idempotency-Key']?.[0] && (
        <p className="booking-form__message" role="alert">{serverErrors['Idempotency-Key'][0]}</p>
      )}
    </div>
  );
}
