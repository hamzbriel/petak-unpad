import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorState, LoadingState, Select, StatusIndicator } from '../components/ui';
import { fetchAvailability, fetchCalendar, fetchFacilities } from '../lib/api';
import {
  addCalendarMonths,
  calendarDays,
  formatDateKey,
  formatJakartaTime,
  jakartaDayRange,
  jakartaTodayKey,
  monthDateRange,
} from '../lib/jakartaTime';
import type { CalendarEvent, Facility, FacilityAvailability } from '../types/api';
import '../features/calendar/calendar.css';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const EMPTY_EVENTS: CalendarEvent[] = [];

export function CalendarPage() {
  const [searchParams] = useSearchParams();
  const requestedFacilityId = searchParams.get('facility_id');
  const today = jakartaTodayKey();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [facilityId, setFacilityId] = useState(requestedFacilityId ?? '');
  const [selectedDate, setSelectedDate] = useState(today);
  const [month, setMonth] = useState(() => {
    const [year, monthNumber] = today.split('-').map(Number);
    return { year, month: monthNumber };
  });
  const [loadingFacilities, setLoadingFacilities] = useState(true);
  const [facilityError, setFacilityError] = useState<string | null>(null);
  const [facilityRevision, setFacilityRevision] = useState(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [calendarResult, setCalendarResult] = useState<{
    key: string;
    events: CalendarEvent[];
    error: string | null;
  } | null>(null);
  const [availabilityResult, setAvailabilityResult] = useState<{
    key: string;
    data: Pick<FacilityAvailability, 'blocked_intervals' | 'pending_count' | 'operating_hours'>;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadFacilities() {
      setLoadingFacilities(true);
      setFacilityError(null);

      try {
        const response = await fetchFacilities({ per_page: 100 });

        if (!active) {
          return;
        }

        setFacilities(response.data);
        setFacilityId((current) => {
          const preferred = requestedFacilityId ?? current;
          return response.data.some((facility) => facility.id === preferred)
            ? preferred
            : response.data[0]?.id ?? '';
        });
      } catch {
        if (active) {
          setFacilityError('Daftar fasilitas tidak dapat dimuat.');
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
  }, [requestedFacilityId, facilityRevision]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        setRefreshVersion((value) => value + 1);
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

  const monthRange = useMemo(() => monthDateRange(month.year, month.month), [month]);
  const calendarKey = `${facilityId}|${monthRange.startAt}|${monthRange.endAt}|${refreshVersion}`;
  const currentCalendarResult = calendarResult?.key === calendarKey ? calendarResult : null;
  const events = currentCalendarResult?.events ?? EMPTY_EVENTS;
  const calendarError = currentCalendarResult?.error ?? null;
  const loadingCalendar = Boolean(facilityId) && currentCalendarResult === null;

  useEffect(() => {
    if (!facilityId) {
      return;
    }

    let active = true;

    void fetchCalendar({
      facility_id: facilityId,
      start_at: monthRange.startAt,
      end_at: monthRange.endAt,
    })
      .then((response) => {
        if (active) {
          setCalendarResult({ key: calendarKey, events: response.data, error: null });
        }
      })
      .catch(() => {
        if (active) {
          setCalendarResult({
            key: calendarKey,
            events: [],
            error: 'Ketersediaan kalender tidak dapat dimuat.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [facilityId, monthRange, calendarKey]);

  const selectedDayRange = useMemo(() => jakartaDayRange(selectedDate), [selectedDate]);
  const availabilityKey = `${facilityId}|${selectedDayRange.startAt}|${selectedDayRange.endAt}|${refreshVersion}`;
  const currentAvailabilityResult = availabilityResult?.key === availabilityKey ? availabilityResult : null;
  const availability = currentAvailabilityResult?.data ?? null;
  const availabilityError = currentAvailabilityResult?.error ?? null;
  const loadingAvailability = Boolean(facilityId) && currentAvailabilityResult === null;

  useEffect(() => {
    if (!facilityId) {
      return;
    }

    let active = true;

    void fetchAvailability(facilityId, selectedDayRange.startAt, selectedDayRange.endAt)
      .then((response) => {
        if (active) {
          setAvailabilityResult({ key: availabilityKey, data: response.data, error: null });
        }
      })
      .catch(() => {
        if (active) {
          setAvailabilityResult({
            key: availabilityKey,
            data: {
              blocked_intervals: [],
              pending_count: 0,
              operating_hours: { opens_at: '', closes_at: '' },
            },
            error: 'Rincian jadwal untuk tanggal ini tidak dapat dimuat.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [facilityId, selectedDayRange, availabilityKey]);

  const days = useMemo(() => calendarDays(month.year, month.month), [month]);
  const busyDays = useMemo(() => {
    const result = new Set<string>();

    events.forEach((event) => {
      result.add(new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(event.starts_at)));
    });

    return result;
  }, [events]);
  const selectedFacility = facilities.find((facility) => facility.id === facilityId);
  const dayIntervals = availability?.blocked_intervals ?? [];

  function moveMonth(offset: number) {
    setMonth((current) => addCalendarMonths(current.year, current.month, offset));
  }

  if (loadingFacilities) {
    return <LoadingState label="Memuat fasilitas..." />;
  }

  if (facilityError) {
    return (
      <ErrorState
        message={facilityError}
        onRetry={() => setFacilityRevision((value) => value + 1)}
      />
    );
  }

  if (facilities.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Belum ada fasilitas yang dapat dipinjam"
          description="Fasilitas aktif akan muncul di kalender setelah tersedia di katalog."
        />
      </Card>
    );
  }

  return (
    <div className="calendar-page">
      <header className="calendar-page__header">
        <div>
          <p className="eyebrow">Jadwal fasilitas</p>
          <h1>Kalender ketersediaan</h1>
          <p>Pilih fasilitas dan tanggal untuk melihat jadwal yang sudah terpakai.</p>
        </div>
        <Select
          label="Fasilitas"
          value={facilityId}
          onChange={(event) => setFacilityId(event.target.value)}
        >
          {facilities.map((facility) => (
            <option key={facility.id} value={facility.id}>{facility.name}</option>
          ))}
        </Select>
      </header>

      <div className="calendar-page__layout">
        <Card className="availability-calendar">
          <div className="availability-calendar__toolbar">
            <Button variant="quiet" aria-label="Bulan sebelumnya" onClick={() => moveMonth(-1)}>‹</Button>
            <h2>{formatDateKey(`${month.year}-${String(month.month).padStart(2, '0')}-01`, {
              month: 'long',
              year: 'numeric',
            })}</h2>
            <Button variant="quiet" aria-label="Bulan berikutnya" onClick={() => moveMonth(1)}>›</Button>
          </div>

          <div className="availability-calendar__grid" role="grid" aria-label="Kalender bulanan">
            {WEEKDAYS.map((day) => (
              <span className="availability-calendar__weekday" role="columnheader" key={day}>{day}</span>
            ))}
            {days.map((day) => {
              const isCurrentMonth = day.startsWith(`${month.year}-${String(month.month).padStart(2, '0')}`);
              const isBusy = busyDays.has(day);

              return (
                <button
                  type="button"
                  role="gridcell"
                  key={day}
                  className={[
                    'availability-calendar__day',
                    isCurrentMonth ? '' : 'availability-calendar__day--outside',
                    selectedDate === day ? 'availability-calendar__day--selected' : '',
                    day === today ? 'availability-calendar__day--today' : '',
                  ].filter(Boolean).join(' ')}
                  aria-label={`${formatDateKey(day)}${isBusy ? ', ada jadwal terpakai' : ', tidak ada jadwal terpakai'}`}
                  aria-pressed={selectedDate === day}
                  onClick={() => setSelectedDate(day)}
                >
                  <span>{Number(day.slice(-2))}</span>
                  {isBusy && <span className="availability-calendar__dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="availability-calendar__legend" aria-label="Keterangan kalender">
            <span><i className="availability-calendar__legend-dot" /> Ada jadwal terpakai</span>
            <span><i className="availability-calendar__legend-today" /> Hari ini</span>
          </div>

          {loadingCalendar && <LoadingState label="Memperbarui kalender..." />}
          {calendarError && (
            <ErrorState message={calendarError} onRetry={() => setRefreshVersion((value) => value + 1)} />
          )}
        </Card>

        <Card className="calendar-day">
          <div className="calendar-day__heading">
            <div>
              <h2>{formatDateKey(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
              <p>{selectedFacility?.name}</p>
            </div>
            {!loadingAvailability && !availabilityError && (
              <StatusIndicator
                tone={dayIntervals.length ? 'warning' : 'success'}
                label={dayIntervals.length ? 'Ada jadwal terpakai' : 'Tersedia'}
              />
            )}
          </div>

          {loadingAvailability && <LoadingState label="Memuat ketersediaan..." />}
          {availabilityError && (
            <ErrorState message={availabilityError} onRetry={() => setRefreshVersion((value) => value + 1)} />
          )}

          {!loadingAvailability && !availabilityError && (
            <>
              <p className="calendar-day__hours">
                Jam operasional {availability?.operating_hours.opens_at}–{availability?.operating_hours.closes_at} WIB
              </p>
              {availability?.pending_count ? (
                <p className="calendar-day__pending" role="status">
                  Ada {availability.pending_count} pengajuan menunggu. Slot belum dijamin sampai disetujui.
                </p>
              ) : null}
              {dayIntervals.length === 0 ? (
                <EmptyState
                  title="Belum ada jadwal terpakai"
                  description="Jadwal yang sudah disetujui masih dapat berubah. Pengajuan baru tetap menunggu verifikasi."
                />
              ) : (
                <ul className="calendar-day__intervals">
                  {dayIntervals.map((interval) => (
                    <li key={`${interval.starts_at}-${interval.ends_at}`}>
                      <span className="calendar-day__interval-dot" aria-hidden="true" />
                      <span>{interval.label}</span>
                      <strong>{formatJakartaTime(interval.starts_at)}–{formatJakartaTime(interval.ends_at)} WIB</strong>
                    </li>
                  ))}
                </ul>
              )}
              {selectedFacility && (
                <Link
                  className="button button--primary calendar-day__cta"
                  to={`/app/bookings/new?facility_id=${encodeURIComponent(selectedFacility.id)}&date=${encodeURIComponent(selectedDate)}`}
                >
                  Ajukan peminjaman
                </Link>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
