---
"drivetutorial": patch
---

Extract storage/quota/id logic to pure modules + cover with tests. 20 tests.

`src/lib/storage.ts` — `formatBytes`, `checkQuota`, `deriveFileKey`,
`USER_STORAGE_QUOTA_BYTES`, `ACCOUNT_STORAGE_LIMIT_BYTES`.
`src/lib/folder-id.ts` — `parseFolderId`.

**Quota redesign.** Per-user cap was 2 GB = UploadThing free plan's *account-wide*
limit, so one user could eat the whole plan and everyone else's uploads would fail
inside UploadThing with an opaque error. Now two ceilings: 256 MB per user (~8 users
fit) and 2 GB account-wide via new `QUERIES.getStorageUsedByAccount()`. Both checked
before bytes transfer, both give a message we control.

`parseFolderId` stricter than old `Number()` check — `""`, `" "`, `"0x10"`,
`"Infinity"` no longer coerce into DB queries.

Dedup: `formatFileSize` in file-row.tsx deleted, uses shared `formatBytes`.
