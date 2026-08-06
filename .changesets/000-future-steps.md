# Future steps

Per-phase. Concise.

## P0 — deploy / secrets

- Drop `DATABASE_URL` from Netlify UI env. Removed from `src/env.js` (app only talks
  SingleStore via `SINGLESTORE_*`), still set remotely. Dead config.
- ~~Audit history for committed secrets.~~ Done, see `006`. No access-granting credential
  was ever committed. `SINGLESTORE_USER` and `SINGLESTORE_DB_NAME` were, via `.env.example`
  (`fa145ad`); low severity without host or password. Rotate the user when convenient.
- ~~Script the leak check, run pre-push.~~ Done — `scripts/scan-secrets.mjs` +
  `.githooks/pre-push`, wired by `npm run prepare`. Still worth adding to CI when there
  is a CI.

## P1 — test harness

- Coverage thresholds once suite is bigger (`vitest --coverage`, v8 provider).
- Consider jsdom + `@testing-library/react` only when a component seam actually needs
  it. Deliberately skipped now — `popModalHistoryEntry` is one trivial branch, not
  worth the dep.
- ~~Split unit vs integration.~~ Done — integration has its own config and script, and is
  excluded from the build gate. Unit suite still ~350ms.

## P2 — logic / correctness

- ~~Integration tests vs seeded SingleStore.~~ Written, see `007`. 14 tests. Not yet run:
  needs `SINGLESTORE_TEST_DB_NAME` set to a database you are willing to have written to.
  `npm run test:integration`.
- Backfill `fileKey` on legacy rows → `scripts/backfill-file-keys.mjs`, written, not run.
  Dry run by default. Once it reports zero remaining, delete the URL branch in
  `deriveFileKey` and its test cases.
- `getStorageUsedByAccount()` is a full `SUM(size)` scan on every upload. Fine at
  tutorial scale; cache or maintain a running total if the table grows.
- ~~Quota is enforced but never *shown*.~~ Done — `storageUsage()` + `StorageBar` in the
  drive header.
- ~~`deleteFile` has no retry path.~~ Done — `retry()` wraps the UploadThing call, 3
  attempts with backoff. Still throws when exhausted, by design.

## P3 — platform / UI

- ~~Landing page "75% of 1TB used" is hardcoded decoration.~~ Done — states the real
  allowance from `USER_STORAGE_QUOTA_BYTES`; `/` is static so it shows no usage.
- Node 22 set, plus `.nvmrc` and `engines`. The Agent Runner's Node 18 banner reads a
  separate Netlify project setting — needs a change in the Netlify UI, not the repo.
- `NEXT_PUBLIC_POSTHOG_HOST` validated in `src/env.js` but only read as documentation —
  the region actually lives in netlify.toml's redirect. Single-source it or drop the var.
- ~~No `loading.tsx` outside `f/[folderid]`.~~ Done — skeleton extracted to
  `components/drive-skeleton.tsx`, rendered by `/drive` too. `/` is static now, so it
  needs none.

## P4 — database

- SingleStore → Netlify Postgres. Planned in `005-postgres-migration-plan.md`. Phase 0
  (integration tests against the current DB) is the gate for everything after it.
