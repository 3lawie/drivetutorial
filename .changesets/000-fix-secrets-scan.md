---
"drivetutorial": patch
---

Fix Netlify secrets scan failing deploy.

Scan flagged 2 non-secrets: `NEXT_PUBLIC_POSTHOG_HOST` (public by design, also the
redirect target in netlify.toml so no path omit could fix it) and `SINGLESTORE_PORT`
`3333` (4-digit num, matches chunk hashes).

`SECRETS_SCAN_OMIT_PATHS` was wrong lever — silenced entire build output. Swapped for
`SECRETS_SCAN_OMIT_KEYS` scoped to 4 public/non-sensitive keys. Real secrets scanned
again incl build output.

Verified: 0 hits in `.next`/`.netlify` for CLERK_SECRET_KEY, SINGLESTORE_PASS/USER/
HOST/DB_NAME, UPLOADTHING_TOKEN. All 4 omitted keys do appear (5-11 files) — omit is
necessary and correctly scoped.
