---
"drivetutorial": minor
---

Two items off the queue: a local secret scanner with a pre-push hook, and a retry
around the UploadThing delete.

## History audit — result

Ran `git log --all -S <value>` for every sensitive value in `.env`:

| key | committed? |
|---|---|
| `SINGLESTORE_PASS` | never |
| `SINGLESTORE_HOST` | never |
| `CLERK_SECRET_KEY` | never |
| `UPLOADTHING_TOKEN` | never |
| `NEXT_PUBLIC_POSTHOG_KEY` | never |
| `SINGLESTORE_USER` | **yes** — `fa145ad`, removed `bb7dd84` |
| `SINGLESTORE_DB_NAME` | **yes** — `fa145ad`, removed `bb7dd84` |

Both were real values in `.env.example` (27 and 20 chars, high entropy — not
placeholder text matching by accident). `.env.example` is all placeholders today, but
history keeps the originals.

**No credential that grants access was ever committed.** A username and a database name
without the host or password do not authenticate. Severity is low, and a history
rewrite is not proportionate — the mitigation is preventing the next one, which is
what the scanner below does. Whether the repo is public was not verifiable from here
(GitHub API unreachable); if it is, treat that username as known and rotate it when
convenient.

## `scripts/scan-secrets.mjs`

Replaces the manual bash loop from `000-future-steps.md` P0. Scans two surfaces:

- **Tracked files** — this is the check that would have caught `fa145ad`.
- **Build output** — a secret inlined into a client bundle ships to every visitor.

Omit list is parsed out of `netlify.toml`'s `SECRETS_SCAN_OMIT_KEYS` rather than
duplicated, so the local scan and the deploy scan cannot drift. A tracked `.env` short
-circuits everything with its own message. Values are never printed — findings name the
key and the file.

Node, not bash: Windows dev machine, no bash dependency in the hook, and the toml has to
be parsed.

Verified against a throwaway repo with a planted canary: detects leaks in both surfaces,
respects the omit list, exits non-zero. A scanner that cannot fail is worse than none.

`.githooks/pre-push` runs it; `npm run prepare` points `core.hooksPath` there, so
`npm install` wires it up with no husky dependency. It does not build first — that would
add minutes to every push; Netlify's scanner stays the backstop.

## `retry()` + `deleteFile`

`MUTATIONS.deleteFile` called `utApi.deleteFiles` once. One transient network failure to
a third party surfaced as a failed delete with the row still in the database, and there
was no retry path.

New `src/lib/retry.ts`: 3 attempts, exponential backoff (200ms, 400ms), optional
`shouldRetry` predicate, injectable `sleep` so the 9 tests assert the exact backoff
schedule without waiting. Retrying is safe here specifically because deleting a blob is
idempotent. Exhausting every attempt still throws — that keeps the row and lets the user
retry, rather than orphaning the blob.

39 tests, all green.

## Not done, deliberately

Excluding `/` from the Clerk middleware matcher. The landing response is already an edge
cache hit (`Cache-Status: "Netlify Edge"; hit`), so the measured benefit is
approximately zero, against a change to auth middleware. Not worth the trade.
