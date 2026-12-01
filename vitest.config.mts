import path from "node:path";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const root = import.meta.dirname;
const from = (p: string) => path.join(root, p);

/**
 * Unit and database tests (`npm test`). Database tests run against the
 * DATABASE_URL in .env.local, each inside a transaction that is always
 * rolled back (test/db.ts), so they never leave rows behind.
 */
export default defineConfig({
  resolve: {
    alias: [
      // A transaction-capable client in place of the app's HTTP one
      { find: /^@\/db$/, replacement: from("test/db.ts") },
      // Next-only modules that have no meaning outside a request
      { find: /^server-only$/, replacement: from("test/stubs/empty.ts") },
      { find: /^next\/cache$/, replacement: from("test/stubs/next-cache.ts") },
      { find: /^@\//, replacement: `${root}/` },
    ],
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
    // lib/env.ts validates every variable, as in the app
    env: loadEnv("development", root, ""),
    // Database tests open a websocket and a transaction each
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
