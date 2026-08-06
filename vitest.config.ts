import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    // Node environment only — every seam under test is pure logic. Adding jsdom
    // would buy one trivial DOM branch at the cost of a heavy dependency.
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Integration tests need a live database and their own config. They must not
    // gate `npm run build` — a deploy should not fail because a test cluster is
    // asleep. `npm run test:integration` runs them.
    exclude: ["**/node_modules/**", "**/*.integration.test.ts"],
  },
  resolve: {
    alias: {
      // Mirrors the "~/*" -> "./src/*" mapping in tsconfig.json.
      "~": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
