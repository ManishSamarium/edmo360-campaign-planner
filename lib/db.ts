import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
if (
  process.env.VITEST &&
  (!process.env.DATABASE_URL ||
    new URL(process.env.DATABASE_URL).pathname !== "/edmo_test")
)
  throw Error("Use npm test with an isolated database");
const cache = globalThis as typeof globalThis & { db?: PrismaClient };
export const db = (cache.db ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 }),
}));
