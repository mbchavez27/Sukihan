import { ANALYTICS_TOKEN, LIVE_HOST } from "@/config/constants";

/** Only the live site counts, and never a move link: the counter reports the address, which would hold a whole save. */
export const shouldCountVisit = (token: string, at: { readonly hostname: string; readonly hash: string }): boolean =>
  token !== "" && at.hostname === LIVE_HOST && at.hash === "";

/** Loads Cloudflare's visit counter. It sets no cookies and stores nothing on the device. */
export function countVisit(): void {
  if (!shouldCountVisit(ANALYTICS_TOKEN, location)) return;
  const script = document.createElement("script");
  script.defer = true;
  script.src = "https://static.cloudflareinsights.com/beacon.min.js";
  script.dataset.cfBeacon = JSON.stringify({ token: ANALYTICS_TOKEN });
  document.head.append(script);
}
