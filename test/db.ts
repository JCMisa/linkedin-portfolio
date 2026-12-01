/**
 * Test stand-in for "@/db" (aliased in vitest.config.ts). The app's client
 * is neon-http, which can't hold a transaction open; this one uses Neon's
 * websocket Pool, so each test runs in a real transaction that is rolled
 * back at the end. Code under test imports `db` and gets the transaction.
 */
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as relations from "../db/relations";
import * as tables from "../db/schema";

neonConfig.webSocketConstructor = WebSocket;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const base = drizzle({
  client: pool,
  schema: { ...tables, ...relations },
  casing: "camelCase",
});

type Db = typeof base;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** What `@/db` resolves to during tests: the current test's transaction. */
export let db: Db | Tx = base;

class Rollback extends Error {}

/**
 * Runs `fn` inside a transaction and always rolls it back, so nothing a
 * test writes is ever committed (even when the test passes).
 */
export async function withRollback(fn: (tx: Tx) => Promise<void>) {
  try {
    await base.transaction(async (tx) => {
      db = tx;
      try {
        await fn(tx);
      } finally {
        db = base;
      }
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
}

/** The committed database, outside any test transaction. */
export const committed = base;

export const closePool = () => pool.end();
