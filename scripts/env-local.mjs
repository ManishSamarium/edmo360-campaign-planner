import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const password = randomBytes(24).toString("hex");
const url = new URL("postgresql://127.0.0.1:55432/edmo");
url.username = "planner";
url.password = password;
const settings = readFileSync(".env.example", "utf8")
  .replace(/^DATABASE_URL=$/m, "DATABASE_URL=" + url.href)
  .replace(/^POSTGRES_PASSWORD=$/m, "POSTGRES_PASSWORD=" + password);
writeFileSync(".env", settings, { flag: "wx", mode: 0o600 });
console.log("Created .env for local PostgreSQL. Keep it private.");
