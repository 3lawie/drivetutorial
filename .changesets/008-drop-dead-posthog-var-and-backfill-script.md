---
"drivetutorial": patch
---

Two leftovers: a dead env var removed, and the `fileKey` backfill written.

## `NEXT_PUBLIC_POSTHOG_HOST` removed from the app

It was validated in `src/env.js` and read by nothing. The browser posts to the
same-origin `/ingest` path, and the region is decided by the redirect targets in
`netlify.toml` — which Netlify resolves at the edge and which cannot reference an env
var. So the variable could never have controlled what it appeared to control, and a knob
that does nothing is worse than no knob.

Gone from `src/env.js` and `.env.example`. `ui_host` in the provider stays hardcoded,
now with a comment saying it must name the same region as the redirects; it only builds
"view in PostHog" links.

**It stays in `SECRETS_SCAN_OMIT_KEYS`, deliberately.** Netlify scans variables defined
in its own UI, not only the ones the code reads, and this one's value is the EU URL in
the redirect immediately below it in the same file. Dropping it from the omit list while
the variable still exists in the Netlify UI fails the deploy — the exact failure mode
from `000-fix-secrets-scan.md`. Remove it from both places together or neither.

## `scripts/backfill-file-keys.mjs`

Fills `fileKey` on rows predating the upload route storing it. Those rows are the only
reason `deriveFileKey` still parses keys out of URLs; once none remain, that branch and
its edge-case tests can go, and a file whose URL shape changes stops being undeletable.

**Dry run by default — writes only with `--apply`.** The derived key is what a later
delete hands to UploadThing, so a wrong value there deletes the wrong blob or silently
fails to delete the right one. That is not a script to run optimistically.

It reports three counts: rows missing a key, rows where one can be derived, and rows
where it cannot. The third group needs manual attention — no `/f/` segment in the URL
means deleting the row leaves the blob behind.

Not yet run against anything. Point it at `SINGLESTORE_TEST_DB_NAME` first.
