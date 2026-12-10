import { defineConfig } from "@playwright/test";

// e2e tests run against the production build, served by wrangler like the deploy.
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:4173" },
  webServer: {
    command: "vp build && vp run preview",
    url: "http://localhost:4173",
    timeout: 180_000,
  },
});
