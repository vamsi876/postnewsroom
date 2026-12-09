/** Quiet hours may wrap midnight. start=21 end=7 means 21:00–07:00. */
export function isQuietHour(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

export function hourInTimeZone(date: Date, timeZone: string): number {
  const value = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hourCycle: "h23",
  }).format(date);
  return Number(value);
}

export function shiftOutOfQuietHours(
  date: Date,
  timeZone: string,
  start: number,
  end: number,
): Date {
  const next = new Date(date.getTime());
  for (let i = 0; i < 36; i += 1) {
    const hour = hourInTimeZone(next, timeZone);
    if (!isQuietHour(hour, start, end)) return next;
    next.setTime(next.getTime() + 30 * 60 * 1000);
  }
  return next;
}
