export function peso(amount: number): string {
  const abs = Math.abs(amount);
  let body: string;
  if (abs >= 1e9) body = `${(abs / 1e9).toFixed(2)}B`;
  else if (abs >= 1e6) body = `${(abs / 1e6).toFixed(2)}M`;
  else if (abs >= 1e4) body = `${(abs / 1e3).toFixed(1)}k`;
  else body = Math.round(abs).toLocaleString("en-PH");
  return `${amount < 0 ? "-" : ""}₱${body}`;
}

/** Every peso, with commas, for the cash counter (so a ₱150 bill visibly lands). Big fortunes still shorten. */
export function pesoExact(amount: number): string {
  if (Math.abs(amount) >= 1e7) return peso(amount);
  return `${amount < 0 ? "-" : ""}₱${Math.round(Math.abs(amount)).toLocaleString("en-PH")}`;
}

export const signedPeso = (amount: number): string => `${amount >= 0 ? "+" : ""}${peso(amount)}`;

export const percent = (fraction: number): string => `${Math.round(fraction * 100)}%`;

export const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
