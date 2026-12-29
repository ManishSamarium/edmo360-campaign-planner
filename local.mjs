import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { localUrl } from "./scripts/local-url.mjs";
const connection = localUrl("edmo");
const pg = new EmbeddedPostgres({
  databaseDir: ".pg",
  user: decodeURIComponent(connection.username),
  password: decodeURIComponent(connection.password),
  port: Number(connection.port || 5432),
  persistent: true,
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
});
if (!existsSync(".pg/PG_VERSION")) await pg.initialise();
await pg.start();
process.on("SIGINT", async () => {
  await pg.stop();
  process.exit();
});
setInterval(() => {}, 60000);
