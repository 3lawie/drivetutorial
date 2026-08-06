---
"drivetutorial": minor
---

Cut the two measured LCP causes and surface the quota the app already enforces.

**Font.** `globals.css:1` was `@import url('https://fonts.googleapis.com/...')`.
A CSS `@import` of a remote stylesheet is render-blocking *and* serialized: browser
fetches globals.css → discovers the import → fonts.googleapis.com → fonts.gstatic.com.
Three round trips before the hero `<h1>` can paint. Now `next/font/google` in
`layout.tsx`, self-hosted at build time (`.next/static/media/*.woff2`), exposed as
`--font-inter`, `display: swap`. Zero `fonts.googleapis.com` references left in the
build output — verified by grep over `.next/`.

**Static landing.** `/` called Clerk `auth()` and then read *and wrote* SingleStore
before the first byte, all to compute one button's href — making the whole page
dynamic. `/drive` already runs byte-identical onboarding, so the button points there
and the auth/DB work happens only for visitors who click. Route went `ƒ /` → `○ /`.

**Loading states.** Moving the DB work to `/drive` exposed it: that route renders
nothing but a redirect. Skeleton extracted from `f/[folderid]/loading.tsx` to
`components/drive-skeleton.tsx`, now rendered by both routes so the handoff doesn't
flash a different layout.

**Quota visibility.** Landing said "75% of 1TB used" over a 3/4-filled bar — invented,
and contradicting the real 256 MB / 2 GB limits. Now states the actual allowance with
an empty bar; a static page has no usage to show. The real used/limit bar lives in the
drive header (`components/storage-bar.tsx`), fed by `QUERIES.getStorageUsedByUser`.

New pure `storageUsage()` in `lib/storage.ts`, 10 tests. `level` derives from raw bytes
and the percentage floors rather than rounds — otherwise 255.9 MB of 256 MB would read
100% / "Storage full" next to a label saying space remains.

**Node.** `.nvmrc` = 22, `engines.node >= 20`. Builds already ran 22 via `netlify.toml`;
this is for the Agent Runner banner and local parity.
