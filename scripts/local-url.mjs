import "dotenv/config";
export function localUrl(database) {
  const value =
    (database === "edmo_test" && process.env.TEST_DATABASE_URL) ||
    process.env.DATABASE_URL;
  if (!value)
    throw Error("Run npm run env:local or configure the local database URL.");
  const url = new URL(value);
  if (
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.search ||
    !url.password
  )
    throw Error("Use a local PostgreSQL connection without URL options.");
  if (
    database === "edmo_test" &&
    process.env.TEST_DATABASE_URL &&
    url.pathname !== "/edmo_test"
  )
    throw Error("Use edmo_test for TEST_DATABASE_URL.");
  url.pathname = "/" + database;
  return url;
}
