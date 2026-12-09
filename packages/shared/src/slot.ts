/** Next open clock time on the brand's best hours, expressed as an absolute instant. */
export function nextBestSlot(bestHours: number[], timeZone: string, from = new Date()): Date {
  const hours = (bestHours.length ? bestHours : [9, 15]).filter((hour) => hour >= 0 && hour <= 23).sort((a, b) => a - b);
  const zone = timeZone || "UTC";
  for (let day = 0; day < 21; day += 1) {
    for (const hour of hours) {
      const slot = dateInZone(from, zone, day, hour);
      if (slot.getTime() > from.getTime() + 30_000) return slot;
    }
  }
  return new Date(from.getTime() + 24 * 3600_000);
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  return Number(parts.find((item) => item.type === type)?.value ?? "0");
}

function dateInZone(from: Date, timeZone: string, dayOffset: number, hour: number): Date {
  const today = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hourCycle: "h23",
  }).formatToParts(from);
  const guess = new Date(Date.UTC(part(today, "year"), part(today, "month") - 1, part(today, "day") + dayOffset, hour, 0, 0));
  const shown = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(guess);
  const shownUtc = Date.UTC(part(shown, "year"), part(shown, "month") - 1, part(shown, "day"), part(shown, "hour"), part(shown, "minute"));
  return new Date(guess.getTime() - (shownUtc - guess.getTime()));
}
