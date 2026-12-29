import "dotenv/config";
import pg from "pg";
import { spawnSync } from "node:child_process";
// Always provision a separate local database. Never seed the application's configured database here.
import { localUrl } from "./local-url.mjs";
const url = localUrl("edmo_test");
if (
  process.env.DATABASE_URL &&
  new URL(process.env.DATABASE_URL).pathname === url.pathname
)
  throw Error("Choose a separate application database");
const admin = new URL(url);
admin.pathname = "/postgres";
const client = new pg.Client(admin.href);
await client.connect();
try {
  if (
    !(await client.query("SELECT 1 FROM pg_database WHERE datname='edmo_test'"))
      .rowCount
  )
    await client.query(
      "CREATE DATABASE edmo_test TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'",
    );
} finally {
  await client.end();
}
const env = {
  ...process.env,
  DATABASE_URL: url.href,
  GROQ_MODEL: "",
  GROQ_API_KEY: "",
  MARKETING_PASSWORD: "Testing-Marketing",
  ADVISOR_PASSWORD: "Testing-Advisor",
};
for (const task of ["setup", process.argv[2]]) {
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, "run", task],
    { stdio: "inherit", env },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
