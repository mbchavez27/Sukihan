import type { Rng } from "@/lib/rng";

/**
 * The game calendar. Day 1 is Monday, 4 January; every day after is a real date, so weekends,
 * paydays (the 15th and the last day of the month, "kinsenas" and "katapusan") and Philippine holidays
 * fall where you'd expect. They change who comes, how many, and when.
 */
const START = Date.UTC(2027, 0, 4);
const DAY_MS = 86_400_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** Regular holidays and well-loved occasions, by month (0-based) and date. */
const HOLIDAYS: ReadonlyArray<{ readonly m: number; readonly d: number; readonly name: string }> = [
  { m: 0, d: 1, name: "New Year's Day" },
  { m: 1, d: 14, name: "Valentine's Day" },
  { m: 3, d: 9, name: "Araw ng Kagitingan" },
  { m: 4, d: 1, name: "Labor Day" },
  { m: 5, d: 12, name: "Independence Day" },
  { m: 7, d: 26, name: "National Heroes Day" },
  { m: 10, d: 1, name: "Undas" },
  { m: 10, d: 30, name: "Bonifacio Day" },
  { m: 11, d: 24, name: "Christmas Eve" },
  { m: 11, d: 25, name: "Christmas Day" },
  { m: 11, d: 30, name: "Rizal Day" },
  { m: 11, d: 31, name: "New Year's Eve" },
];

export type DayKind = "weekday" | "weekend";

export interface GameDate {
  readonly day: number;
  readonly year: number;
  /** 0-based month. */
  readonly month: number;
  readonly date: number;
  /** 0 = Sunday … 6 = Saturday. */
  readonly weekday: number;
  readonly kind: DayKind;
  readonly payday: boolean;
  readonly holiday?: string;
  /** "Mon, Jan 4" */
  readonly label: string;
  /** "Monday, January 4" */
  readonly long: string;
}

export function dateOf(day: number): GameDate {
  // Days before day 1 are allowed, so a month grid can show January 1–3 in the right weekday columns.
  const d = new Date(START + (day - 1) * DAY_MS);
  const year = d.getUTCFullYear(), month = d.getUTCMonth(), date = d.getUTCDate(), weekday = d.getUTCDay();
  const lastOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const holiday = HOLIDAYS.find((h) => h.m === month && h.d === date)?.name;
  const long = `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday]}, ${MONTHS_LONG[month]} ${date}`;
  return {
    day, year, month, date, weekday,
    kind: weekday === 0 || weekday === 6 ? "weekend" : "weekday",
    payday: date === 15 || date === lastOfMonth,
    holiday,
    label: `${WEEKDAYS[weekday]}, ${MONTHS[month]} ${date}`,
    long,
  };
}

export const monthName = (month: number): string => MONTHS_LONG[month] ?? "";

/** Extra people who come out to eat, by kind of day. These stack. */
export const WEEKEND_BOOST = 1.15;
export const PAYDAY_BOOST = 1.15;
export const HOLIDAY_BOOST = 1.25;

export function dayDemandFactor(day: number): number {
  const d = dateOf(day);
  return (d.kind === "weekend" ? WEEKEND_BOOST : 1) * (d.payday ? PAYDAY_BOOST : 1) * (d.holiday ? HOLIDAY_BOOST : 1);
}

/** One line for the morning card: why today is (or isn't) special. */
export function dayNote(day: number): string | undefined {
  const d = dateOf(day);
  const notes = [
    d.holiday ? `${d.holiday}! Families eat out today.` : undefined,
    d.payday ? "Payday! People have money to spend." : undefined,
    !d.holiday && d.kind === "weekend" ? "Weekend: families and barkadas, big dinner rush." : undefined,
    !d.holiday && d.kind === "weekday" ? "Weekday: office workers, big lunch rush." : undefined,
  ].filter((n): n is string => !!n);
  return notes.join(" ");
}

/**
 * When someone arrives, as a fraction of the 10 AM–10 PM day. Weekdays have a big lunch rush around noon
 * (office crowd) and a smaller dinner; weekends start late and peak at dinner (families).
 */
export function rushTime(rng: Rng, kind: DayKind = "weekday"): number {
  const lunchShare = kind === "weekday" ? 0.5 : 0.32, dinnerShare = kind === "weekday" ? 0.34 : 0.52;
  const r = rng();
  const centre = r < lunchShare ? (kind === "weekday" ? 0.17 : 0.22) : r < lunchShare + dinnerShare ? 0.68 : 0.03 + rng() * 0.8;
  const spread = (rng() + rng() + rng() - 1.5) * 0.1;
  return Math.min(0.88, Math.max(0.02, centre + spread));
}

/** The rush windows, as fractions of the day, for the clock badge. */
export const LUNCH_RUSH = [0.1, 0.28] as const;
export const DINNER_RUSH = [0.6, 0.78] as const;
export type Rush = "lunch" | "dinner";
export function rushAt(progress: number): Rush | undefined {
  if (progress >= LUNCH_RUSH[0] && progress < LUNCH_RUSH[1]) return "lunch";
  if (progress >= DINNER_RUSH[0] && progress < DINNER_RUSH[1]) return "dinner";
  return undefined;
}

/** Group sizes: weekdays are mostly solo diners and pairs, weekends bring families of four. [weight, size] */
export function partySizes(kind: DayKind): ReadonlyArray<readonly [number, number]> {
  return kind === "weekday" ? [[0.34, 1], [0.42, 2], [0.12, 3], [0.12, 4]] : [[0.12, 1], [0.33, 2], [0.2, 3], [0.35, 4]];
}
