---
"drivetutorial": minor
---

Integration tests for the database layer — 14 tests across ownership filtering, storage
accounting, breadcrumb walking, recursive deletion and renaming. This is P2 of
`000-future-steps.md` and phase 0 of the Postgres migration; the same suite is what
makes that migration verifiable, since it must pass unchanged against Postgres.

**They do not run yet.** `SINGLESTORE_TEST_DB_NAME` is unset, so the suite fails with
instructions rather than passing silently. Set it and they run:

```
SINGLESTORE_TEST_DB_NAME="your_test_db"
npm run test:integration
```

## Safety, since these create and delete rows

- **No default target.** There is deliberately no fallback to `SINGLESTORE_DB_NAME`. A
  forgotten variable must not point destructive tests at production.
- **Every row is scoped to `test:<uuid>`.** Each query in `queries.ts` filters on
  `ownerId`, so a run is isolated from everything else in the database — including a
  parallel run, and including real data if someone points this at a shared cluster
  anyway. `afterAll` removes both synthetic owners.
- **UploadThing is mocked** before `queries.ts` is imported. `deleteFile` calls a paid
  third party holding real blobs; unmocked, running this suite would delete them. The
  spy doubles as the assertion that the right key was derived.
- `getStorageUsedByAccount` is asserted as a floor, not an equality — it legitimately
  counts every other row in the database.

## Separate config, on purpose

`vitest.integration.config.ts`, run by `npm run test:integration`. Kept out of the build
gate: a deploy failing because a test cluster is asleep is how people learn to bypass
the gate. `vitest.config.ts` now excludes `*.integration.test.ts`; the unit suite still
gates `build`.

Two pieces of plumbing were needed. `server-only` throws by design outside a React
Server Component graph, so it is aliased to a stub — without it `queries.ts` cannot load
under Node at all. And `.env` is loaded in `setupFiles` via `process.loadEnvFile` (built
into Node 20.12+, no dotenv dependency) because `src/env.js` validates at import time,
which a `beforeAll` is already too late for.

## Found while writing them

`MUTATIONS.createFolder` took `Omit<DB_FolderType, "id">`, so its type demanded
`createdAt` — which the function never inserts, since the column defaults in the
database. The one production caller dutifully built a `Date` that was thrown away. Type
is now `Omit<DB_FolderType, "id" | "createdAt">` and the caller stopped constructing it.
