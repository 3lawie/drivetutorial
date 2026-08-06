# Future steps

Per-phase. Concise.

## P0 — deploy / secrets

- Drop `DATABASE_URL` from Netlify UI env. Removed from `src/env.js` (app only talks
  SingleStore via `SINGLESTORE_*`), still set remotely. Dead config.
- Audit history for committed secrets: `git log -S "$SINGLESTORE_PASS" --all`. Rotate
  `SINGLESTORE_PASS` / `UPLOADTHING_TOKEN` if ever present. `.env` untracked today.
- Keep leak check in CI, not just local. Script it → `scripts/scan-secrets.sh`, run
  pre-push. Currently a manual bash loop, easy to forget.

## P1 — test harness

- Coverage thresholds once suite is bigger (`vitest --coverage`, v8 provider).
- Consider jsdom + `@testing-library/react` only when a component seam actually needs
  it. Deliberately skipped now — `popModalHistoryEntry` is one trivial branch, not
  worth the dep.
- Watch build time. `vitest run` adds ~300ms today; if it grows, split into
  `test:unit` (gates build) and `test:integration` (nightly).

## P2 — logic / correctness

- Integration tests vs seeded SingleStore: `getStorageUsedByUser`,
  `getStorageUsedByAccount`, `deleteFolder` recursion, ownership filters. All
  currently untested — need test DB + CI creds.
- Backfill `fileKey` on legacy rows, then delete the URL branch in `deriveFileKey`
  entirely. Branch exists only for pre-`fileKey` rows.
- `getStorageUsedByAccount()` is a full `SUM(size)` scan on every upload. Fine at
  tutorial scale; cache or maintain a running total if the table grows.
- Quota is enforced but never *shown*. Surface remaining space in the UI before the
  user hits the wall.
- `deleteFile` throws if UploadThing delete fails, leaving the DB row. Intentional
  (retryable, avoids orphaned blobs) but there is no retry path yet.

## P3 — platform / UI

- Landing page "75% of 1TB used" is hardcoded decoration and now contradicts the real
  256 MB / 2 GB limits. Wire to `USER_STORAGE_QUOTA_BYTES` + actual usage, or cut it.
- Node 22 set. Next 16 will require >=20 anyway; revisit when upgrading Next.
- `NEXT_PUBLIC_POSTHOG_HOST` validated in `src/env.js` but only read as documentation —
  the region actually lives in netlify.toml's redirect. Single-source it or drop the var.
- No `loading.tsx` outside `f/[folderid]`. Root and `/drive` show nothing during
  navigation.
