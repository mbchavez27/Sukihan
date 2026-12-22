import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Without a graphics card every frame is drawn on the processor, so tests need room; `test.slow()` triples this.
  timeout: 90_000,
  retries: process.env.CI ? 2 : 0,
  // CI renders WebGL in software, so one browser per machine; desktop and phone run on separate machines.
  workers: process.env.CI ? 1 : undefined,
  use: { baseURL: "http://localhost:4173", trace: "on-first-retry", launchOptions: { executablePath: process.env.CHROME_PATH } },
  webServer: { command: "VITE_DAY_SECONDS=20 npm run build && npm run preview -- --port 4173", url: "http://localhost:4173", reuseExistingServer: false },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
