import { defineConfig } from "@playwright/test";
if (
  !process.env.DATABASE_URL ||
  new URL(process.env.DATABASE_URL).pathname !== "/edmo_test"
)
  throw Error("Use npm run e2e with an isolated database");
export default defineConfig({
  testDir: "./browser",
  timeout: 60000,
  use: { baseURL: "http://localhost:3181" },
  webServer: {
    command: "npm run start -- -p 3181",
    url: "http://localhost:3181",
    timeout: 120000,
  },
});
