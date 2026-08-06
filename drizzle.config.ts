import { defineConfig } from "drizzle-kit";
import { env } from "~/env";

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  dialect: "singlestore",
  tablesFilter: ["drive_tutorial_*"],
  dbCredentials: {
    host: env.SINGLESTORE_HOST,
    port: parseInt(env.SINGLESTORE_PORT),
    user: env.SINGLESTORE_USER,
    password: env.SINGLESTORE_PASS,
    database: env.SINGLESTORE_DB_NAME,
    // Must match the runtime pool in src/server/db/index.ts — same database,
    // same trust model. Set SINGLESTORE_SSL_CA if the cluster uses a custom root.
    ssl: env.SINGLESTORE_SSL_CA ? { ca: env.SINGLESTORE_SSL_CA } : {},
  },
});