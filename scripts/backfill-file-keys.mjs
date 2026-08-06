#!/usr/bin/env node
/**
 * Backfills `fileKey` on rows that predate the upload route storing it.
 *
 * Those rows are the only reason `deriveFileKey` still parses keys out of URLs.
 * Once every row has a real key, that branch — and the test cases guarding its
 * edges — can be deleted, and a file whose URL shape changes stops being
 * undeletable.
 *
 * Dry run by default. Nothing is written without --apply, because the derived
 * key is what a later delete hands to UploadThing: a wrong value there means
 * deleting the wrong blob, or silently failing to delete the right one.
 *
 *   node scripts/backfill-file-keys.mjs           # report only
 *   node scripts/backfill-file-keys.mjs --apply   # write
 *
 * Reads the same SINGLESTORE_* variables as the app. Set SINGLESTORE_TEST_DB_NAME
 * to aim it at a test database first — which is worth doing.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createConnection } from "mysql2/promise";

const ENV_FILE = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const APPLY = process.argv.includes("--apply");
const DB_NAME = process.env.SINGLESTORE_TEST_DB_NAME ?? process.env.SINGLESTORE_DB_NAME;

for (const key of ["SINGLESTORE_HOST", "SINGLESTORE_PORT", "SINGLESTORE_USER", "SINGLESTORE_PASS"]) {
  if (!process.env[key]) {
    console.error(`${key} is not set. This script needs the same credentials as the app.`);
    process.exit(1);
  }
}

/**
 * Mirrors the URL branch of `deriveFileKey` in src/lib/storage.ts. Kept as a copy
 * rather than an import because that module is TypeScript and this is a plain
 * node script — but the two must agree, so the empty-segment case is handled the
 * same way here: "" is not a key.
 */
function keyFromUrl(url) {
  const key = String(url).split("/f/")[1];
  return key ? key : null;
}

const connection = await createConnection({
  host: process.env.SINGLESTORE_HOST,
  port: Number(process.env.SINGLESTORE_PORT),
  user: process.env.SINGLESTORE_USER,
  password: process.env.SINGLESTORE_PASS,
  database: DB_NAME,
  ssl: process.env.SINGLESTORE_SSL_CA ? { ca: process.env.SINGLESTORE_SSL_CA } : {},
});

console.log(`database: ${DB_NAME}`);
console.log(APPLY ? "mode: APPLY (will write)\n" : "mode: dry run (no writes)\n");

const [rows] = await connection.query(
  "SELECT id, url, fileKey FROM drive_tutorial_files_table WHERE fileKey IS NULL OR fileKey = ''",
);

if (rows.length === 0) {
  console.log("Nothing to backfill — every row already has a fileKey.");
  console.log("The URL branch in deriveFileKey can be deleted once this stays true.");
  await connection.end();
  process.exit(0);
}

const derivable = [];
const stuck = [];
for (const row of rows) {
  const key = keyFromUrl(row.url);
  if (key) derivable.push({ id: row.id, key });
  else stuck.push(row.id);
}

console.log(`rows missing a fileKey: ${rows.length}`);
console.log(`  derivable from url:   ${derivable.length}`);
console.log(`  not derivable:        ${stuck.length}`);

if (stuck.length > 0) {
  console.log(`\nNo key can be derived for ids: ${stuck.join(", ")}`);
  console.log("Their URLs do not contain a /f/ segment. Deleting these rows will remove");
  console.log("the database record but leave the blob in UploadThing — check them by hand.");
}

if (!APPLY) {
  console.log("\nDry run. Re-run with --apply to write the derivable keys.");
  await connection.end();
  process.exit(0);
}

let updated = 0;
for (const { id, key } of derivable) {
  const [result] = await connection.execute(
    "UPDATE drive_tutorial_files_table SET fileKey = ? WHERE id = ? AND (fileKey IS NULL OR fileKey = '')",
    [key, id],
  );
  updated += result.affectedRows;
}

console.log(`\nUpdated ${updated} row(s).`);
if (stuck.length === 0) {
  console.log("Every row now has a fileKey. The URL branch in deriveFileKey is now dead");
  console.log("code — delete it, and its test cases, in a follow-up.");
}

await connection.end();
