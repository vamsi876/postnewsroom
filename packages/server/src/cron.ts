function fieldMatches(part: string, value: number): boolean {
  if (part === "*") return true;
  if (part.startsWith("*/")) {
    const step = Number(part.slice(2));
    return Number.isFinite(step) && step > 0 && value % step === 0;
  }
  return part.split(",").some((piece) => Number(piece) === value);
}

/** Five-field cron in UTC. Supports *, lists, and step values. */
export function cronMatches(expression: string, date: Date): boolean {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) return false;
  const fields = [
    date.getUTCMinutes(),
    date.getUTCHours(),
    date.getUTCDate(),
    date.getUTCMonth() + 1,
    date.getUTCDay(),
  ];
  return parts.every((part, index) => fieldMatches(part, fields[index] ?? -1));
}
