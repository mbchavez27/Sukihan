import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  base: "./",
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // `npm run dev:api` serves the API here. Without it the game runs as for a guest.
  server: { proxy: { "/api": "http://localhost:8787" } },
  test: { environment: "node", include: ["src/__tests__/**/*.test.ts", "worker/__tests__/**/*.test.ts"], exclude: ["e2e/**", "node_modules/**"] },
});
