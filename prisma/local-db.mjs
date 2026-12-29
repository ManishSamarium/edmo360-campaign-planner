import pg from "pg";
import { localUrl } from "../scripts/local-url.mjs";
const c = new pg.Client(localUrl("postgres").href);
await c.connect();
if (!(await c.query("SELECT 1 FROM pg_database WHERE datname='edmo'")).rowCount)
  await c.query(
    "CREATE DATABASE edmo TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'",
  );
await c.end();
