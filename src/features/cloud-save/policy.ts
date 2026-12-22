import { ANALYTICS_TOKEN } from "@/config/constants";

/** The whole policy, shown in the game and on /privacy (Google asks for a public page). Keep it true and short. */
export const POLICY = `<h2>What we save</h2>
  <p><b>Playing without signing in?</b> Your restaurant stays on your device.</p>
  <p><b>Signed in?</b> We keep your last 3 saves, your Google account number, and your sign-in dates and key. One cookie keeps you signed in.</p>
  <p><b>Never:</b> your name, email or password. No ads, no selling.</p>${ANALYTICS_TOKEN ? "\n  <p><b>Visits:</b> we count them, with things like country and device, but not who you are.</p>" : ""}
  <p><b>Who helps:</b> Google signs you in. Cloudflare runs the game, stores the saves, and checks internet addresses to block spam.</p>
  <p><b>Want it gone?</b> Main menu, Cloud save, What we save, then <b>Delete my cloud data</b>.</p>
  <p class="hint">Questions? <a href="https://github.com/mbchavez27/Sukihan/issues" target="_blank" rel="noopener">Ask us on GitHub</a>.</p>`;
