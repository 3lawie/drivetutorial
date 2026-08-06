import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Integration tests — they talk to a real SingleStore cluster.
 *
 * Kept out of `vitest.config.ts` so `npm run build` never depends on a database
 * being reachable. A deploy failing because a test cluster is asleep teaches
 * people to bypass the gate.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    // A cold cluster plus a TLS handshake is slow; the default 5s is not enough.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Shared database rows mean parallel files would interfere with each other.
    fileParallelism: false,
    setupFiles: ["src/server/db/test-support/load-env.ts"],
  },
  resolve: {
    alias: [
      { find: "~", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
      // `server-only` throws by design when imported outside a React Server
      // Component graph. queries.ts imports it, so it has to be neutralised for
      // the module to load under Node at all.
      {
        find: /^server-only$/,
        replacement: fileURLToPath(
          new URL("./src/server/db/test-support/server-only-stub.ts", import.meta.url),
        ),
      },
    ],
  },
});
