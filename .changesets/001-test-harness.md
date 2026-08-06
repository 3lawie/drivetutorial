---
"drivetutorial": minor
---

Add Vitest. Project had zero test infra.

`vitest.config.ts` node env (no jsdom — every seam under test is pure), `~` alias
mirrors tsconfig. Scripts `test` + `test:run`.

`build` now `vitest run && next build` — gates deploy on tests. Done via package.json
not netlify.toml because build command origin is **ui**, so a toml `[build] command`
may not override; Netlify runs `npm run build` either way.

Requires Node >=20 (Vitest floor). `NODE_VERSION = "22"` set in netlify.toml — was 18,
EOL and below that floor.
