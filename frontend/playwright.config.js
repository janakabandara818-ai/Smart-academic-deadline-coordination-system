import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";
import { API_ORIGIN, MODULES_URL } from "./tests/browser/api.js";

const frontendOrigin = "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: frontendOrigin,
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1050 },
  },
  webServer: [
    {
      command: "bun run dev --host 127.0.0.1 --port 5173 --strictPort",
      url: frontendOrigin,
      env: { VITE_API_BASE_URL: API_ORIGIN },
      reuseExistingServer: false,
    },
    {
      command: "bun run start",
      cwd: fileURLToPath(new URL("../backend/", import.meta.url)),
      url: MODULES_URL,
      env: {
        NODE_ENV: "test",
        HOST: "127.0.0.1",
        PORT: "5030",
        FRONTEND_ORIGIN: frontendOrigin,
      },
      reuseExistingServer: false,
    },
  ],
});
