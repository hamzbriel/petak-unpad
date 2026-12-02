const JAKARTA_TIMEZONE = 'Asia/Jakarta';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function jakartaDateKey(instant: Date | string): string {
  const date = instant instanceof Date ? instant : new Date(instant);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

export function jakartaTodayKey(): string {
  return jakartaDateKey(new Date());
}

export function addCalendarDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addCalendarMonths(year: number, month: number, offset: number): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
  };
}

export function jakartaDateTimeToUtc(dateKey: string, time: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);

  return new Date(Date.UTC(year, month - 1, day, hour - 7, minute)).toISOString();
}

export function jakartaDayRange(dateKey: string): { startAt: string; endAt: string } {
  return {
    startAt: jakartaDateTimeToUtc(dateKey, '00:00'),
    endAt: jakartaDateTimeToUtc(addCalendarDays(dateKey, 1), '00:00'),
  };
}

export function formatJakartaDate(
  instant: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
): string {
  return new Intl.DateTimeFormat('id-ID', {
    ...options,
    timeZone: JAKARTA_TIMEZONE,
  }).format(new Date(instant));
}

export function formatJakartaDateRange(
  startsAt: string,
  endsAt: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  const startDate = formatJakartaDate(startsAt, options);
  const endDate = formatJakartaDate(endsAt, options);

  return startDate === endDate ? startDate : `${startDate} – ${endDate}`;
}

export function formatJakartaDateTimeRange(startsAt: string, endsAt: string): string {
  const dateOptions: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  const startDate = formatJakartaDate(startsAt, dateOptions);
  const endDate = formatJakartaDate(endsAt, dateOptions);
  const startTime = formatJakartaTime(startsAt);
  const endTime = formatJakartaTime(endsAt);

  return startDate === endDate
    ? `${startDate} · ${startTime}–${endTime} WIB`
    : `${startDate} ${startTime} – ${endDate} ${endTime} WIB`;
}

export function formatJakartaTime(instant: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(instant));
}

export function formatDateKey(dateKey: string, options: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));

  return new Intl.DateTimeFormat('id-ID', {
    ...options,
    timeZone: JAKARTA_TIMEZONE,
  }).format(date);
}

export function formatDateKeyRange(
  startDate: string,
  endDate: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  const start = formatDateKey(startDate, options);
  const end = formatDateKey(endDate, options);

  return start === end ? start : `${start} – ${end}`;
}

export function calendarDays(year: number, month: number): string[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  const start = new Date(Date.UTC(year, month - 1, 1 - mondayOffset));

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + index));

    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  });
}

export function monthDateRange(year: number, month: number): { startAt: string; endAt: string } {
  const startKey = `${year}-${pad(month)}-01`;
  const nextMonth = addCalendarMonths(year, month, 1);
  const endKey = `${nextMonth.year}-${pad(nextMonth.month)}-01`;

  return {
    startAt: jakartaDateTimeToUtc(startKey, '00:00'),
    endAt: jakartaDateTimeToUtc(endKey, '00:00'),
  };
}
