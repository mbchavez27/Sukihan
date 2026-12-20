const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Day 0 is 1 January 2027. */
export const dateOfDay = (day: number): Date => new Date(Date.UTC(2027, 0, 1 + day));

export function formatGameDate(day: number): string {
  const d = dateOfDay(day);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** Christmas rush, Holy Week dip, rainy season, paydays (15th and 30th) and weekends. */
export function seasonFactor(day: number): number {
  const d = dateOfDay(day);
  const month = d.getUTCMonth(), date = d.getUTCDate(), weekday = d.getUTCDay();
  let f = 1;
  if (month === 11) f *= 1.25;
  if (month === 10) f *= 1.08;
  if (month === 3) f *= 0.92;
  if (month >= 5 && month <= 8) f *= 0.95;
  if (date === 15 || date === 30) f *= 1.15;
  if (weekday === 0 || weekday === 6) f *= 1.12;
  return f;
}

export const isTyphoonSeason = (day: number): boolean => {
  const m = dateOfDay(day).getUTCMonth();
  return m >= 5 && m <= 10;
};
