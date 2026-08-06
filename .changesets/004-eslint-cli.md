---
"drivetutorial": patch
---

`next lint` → plain ESLint CLI. The command is deprecated in Next 15.5 and gone in
Next 16; migrating now keeps it off the critical path of that upgrade.

Scripts only — `.eslintrc.cjs` stays eslintrc format, which ESLint 8 reads natively.
No ESLint 9 / flat-config migration bundled in; that is a separate, larger change and
`eslint-config-next` support for it lands on its own schedule.

`next lint` implicitly knew which directories to skip and which to lint. The plain CLI
does not, so scope had to be made explicit:

- `.eslintignore` covers `.next/`, `.netlify/`, `drizzle/` and the generated
  `next-env.d.ts` (whose triple-slash references are required, and which Next rewrites
  on every build).
- An `overrides` block exempts the three root build-tooling configs from two rules
  aimed at application source: Tailwind plugins ship as CommonJS, and PostCSS and
  Prettier both expect a bare object as the default export.

Net effect on enforcement: unchanged for `src/`, plus the root configs are now linted
at all, which they never were.
