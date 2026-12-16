// Office is in India: "today" and all log times use India time.
export const TZ = "Asia/Kolkata";

/** Today's date (YYYY-MM-DD) in India time. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function thisMonth(): string {
  return todayISO().slice(0, 7);
}

export function isValidDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidMonth(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

function utc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(iso: string, opts: Intl.DateTimeFormatOptions): string {
  return utc(iso).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
}

export function addDays(iso: string, n: number): string {
  const dt = utc(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

/** Monday of the week that contains the date. */
export function weekStart(iso: string): string {
  const dow = (utc(iso).getUTCDay() + 6) % 7; // Mon = 0
  return addDays(iso, -dow);
}

export function isWeekend(iso: string): boolean {
  const d = utc(iso).getUTCDay();
  return d === 0 || d === 6;
}

/** "Wed, 16 Dec 2026" */
export function prettyDate(iso: string): string {
  return fmt(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/** "Wednesday, 16 December" */
export function longDate(iso: string): string {
  return fmt(iso, { weekday: "long", day: "numeric", month: "long" });
}

/** "Wed" */
export function weekdayShort(iso: string): string {
  return fmt(iso, { weekday: "short" });
}

/** "16 Dec" */
export function shortDate(iso: string): string {
  return fmt(iso, { day: "numeric", month: "short" });
}

/** Today / Tomorrow / Yesterday / "Next Monday" style label for the eyebrow. */
export function relativeLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  return date < today ? "Past date" : "Upcoming";
}

/** "2026-12" plus n months. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Every date shown in a Monday-first month calendar, including the spill-over days. */
export function monthGrid(month: string): string[] {
  const first = weekStart(`${month}-01`);
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const end = addDays(weekStart(last), 6);
  const out: string[] = [];
  for (let d = first; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** "December 2026" */
export function prettyMonth(month: string): string {
  return fmt(`${month}-01`, { month: "long", year: "numeric" });
}
