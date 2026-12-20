import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: "http://localhost:4173", trace: "on-first-retry", launchOptions: { executablePath: process.env.CHROME_PATH } },
  webServer: { command: "VITE_DAY_SECONDS=20 npm run build && npm run preview -- --port 4173", url: "http://localhost:4173", reuseExistingServer: false },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
