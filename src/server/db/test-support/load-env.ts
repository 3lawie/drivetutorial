/**
 * Loads `.env` into `process.env` before any test module is imported.
 *
 * `src/env.js` validates at import time and `queries.ts` builds a `UTApi` at
 * module scope, so the variables have to exist before the first import — a
 * beforeAll hook is already too late.
 *
 * `process.loadEnvFile` is built into Node 20.12+; the project pins 22, so this
 * needs no dotenv dependency.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// fileURLToPath, not URL.pathname — the latter yields "/C:/..." on Windows.
const ENV_FILE = fileURLToPath(new URL("../../../../.env", import.meta.url));

if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

// The target database is chosen deliberately and separately from the one the app
// runs against, so a mistyped variable cannot send a test suite that creates and
// deletes rows at production data.
if (process.env.SINGLESTORE_TEST_DB_NAME) {
  process.env.SINGLESTORE_DB_NAME = process.env.SINGLESTORE_TEST_DB_NAME;
}
