# SingleStore → Netlify Postgres — plan, not a change

No code in this document ships. It exists so the decision is made on facts.

Netlify's managed Postgres is Neon underneath. That matters: the escape hatch is a
connection string, so the coupling is to Neon, not to Netlify's UI.

## Why it's worth doing

**1. The connection model is wrong for serverless — this is the main prize.**
`src/server/db/index.ts` builds a `mysql2` TCP pool. In a Netlify function every cold
invocation pays a TCP + TLS + MySQL handshake before the first row comes back, and the
pool it warms is thrown away when the instance dies. `maxIdle: 0` is already there
because pooling in this environment doesn't work. Neon's driver goes over HTTP: no
handshake, no pool, nothing to keep warm. `/f/[folderid]` is dynamic and issues four
queries per render — this is exactly the path that pays today.

**2. Two hot queries are N round trips that should be one.**
`getAllParentsForFolders` walks the folder chain one `SELECT` per level — breadcrumbs
five deep are five *serial* queries. `getFolderChildren` recurses the same way, fanning
out per level, and `deleteFolder` sits on top of it. Postgres does this in a single
`WITH RECURSIVE`. (SingleStore's recursive-CTE support is the thing to confirm against
your cluster version before quoting this as a win — but the current code doesn't use
one either way.)

**3. Real foreign keys.** `parent` is a bare `bigint` today with nothing enforcing it.
Postgres gives `REFERENCES folders_table(id) ON DELETE CASCADE`, which retires most of
the hand-rolled recursive delete — currently a `Promise.all` fan-out that can fail
halfway and orphan rows. Note the limit: a cascade deletes DB rows, not UploadThing
blobs, so `deleteFolder` still has to collect file keys *before* deleting.

**4. `$returningId()` disappears.** MySQL and SingleStore have no `RETURNING`, so
Drizzle emulates it in `createRootFolder`. Postgres has it natively: `.returning({ id })`.

**5. The ops surface shrinks.** Six env vars (`SINGLESTORE_HOST/PORT/USER/PASS/DB_NAME/SSL_CA`),
the custom-CA branch in two files, and one entry in `SECRETS_SCAN_OMIT_KEYS`
(`SINGLESTORE_PORT`, a 4-digit number that false-positives against chunk hashes) all
collapse into one auto-injected `NETLIFY_DATABASE_URL`.

## What it costs — read this before saying yes

**The real risk is not the dialect, it's that the DB layer has zero test coverage.**
`000-future-steps.md` P2 already flags this. Migrating an untested layer means the only
way to find a regression is a user hitting it. That dictates the order below: the tests
come first and become the migration's acceptance criteria, run once against SingleStore
and again against Postgres.

- **IDs must survive.** Folder URLs are `/f/{id}`. Every existing link and bookmark
  breaks if ids are reassigned. The copy has to preserve them, and the identity
  sequence must then be advanced past `max(id)` — skip that and the first insert after
  cutover collides with an existing row.
- **`bigint unsigned` has no Postgres equivalent.** `bigint generated always as identity`
  instead; the range is not remotely a concern here.
- **Timestamps.** MySQL `timestamp` → `timestamptz`. Worth an explicit check rather than
  an assumption, since `createdAt` is user-visible.
- **Writes during the copy window are lost** unless there's a short freeze or a delta
  re-copy at cutover.
- Query-builder syntax barely changes — the churn is imports, the table creator, and
  `$returningId`.

## Flow

Each phase is independently revertible, and nothing before phase 5 touches production.

**0 — Make it verifiable.** Integration tests for `QUERIES` / `MUTATIONS` against a
seeded database: ownership filters, `getStorageUsedByUser` / `ByAccount`, the
`deleteFolder` recursion, breadcrumb walking. Run green on SingleStore. These are the
acceptance criteria for phases 3–5. *Do not skip this phase.*

**1 — Provision.** Netlify UI → Postgres. `NETLIFY_DATABASE_URL` is injected
automatically. Add `@neondatabase/serverless`; Drizzle already ships `drizzle-orm/neon-http`.

**2 — Schema, side by side.** Rewrite `schema.ts` to `pgTableCreator`, identity columns,
real FKs on `parent`. `drizzle.config.ts` dialect → `postgresql`. Generate and push to
the empty database. SingleStore is still serving production, untouched.

**3 — Copy the data.** Export both tables preserving ids, import, then advance the
sequences past `max(id)`. Verify two things match on both sides: row counts, and
`SUM(size)` per owner — that second one is what the quota check reads, so a mismatch
silently changes what users are allowed to upload.

**4 — Flip the dialect.** `db/index.ts` → `drizzle-orm/neon-http`, `$returningId()` →
`.returning({ id })`. Run phase 0's tests against Postgres. They must pass unchanged.

**5 — Cut over.** Netlify branch deploy pointed at the new database first, exercised by
hand: upload, delete, rename, deep folder nav. Then merge. Leave SingleStore running
read-only for a rollback window before retiring the credentials.

**6 — Collect the winnings.** Remove the `SINGLESTORE_*` vars, the SSL-CA branches, and
the `SINGLESTORE_PORT` scan omit. Then the changes Postgres actually unlocks: recursive
CTE for breadcrumbs and folder children, `ON DELETE CASCADE` for folder deletion.

## Recommendation

Worth doing, in this order, and phase 0 is not optional. Phases 0–4 are safe to run
whenever; phase 5 wants a quiet window. Doing it before the app has real users is
considerably cheaper than doing it after.
