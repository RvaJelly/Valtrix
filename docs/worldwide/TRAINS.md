# Release C: train log

Kept by the conductor (PLAN.md, "The conductor"). One entry per step: date, base commit, packages and their
handover SHAs, merge commit, gate result with times, follow-ups. Times are UTC.

## P0. The design on GitHub (2 December 2026)

- The design, plan, decisions and inventories were committed and pushed before this step (a33d7d8, 0873c49).
- This commit adds the wave 0.1 contract `i18n/core/types.ts` (verbatim from PLAN.md) and `i18n/tsconfig.json`
  (`core/**/*.ts` and `data/*.ts`, ES2023, Bundler resolution so `.ts` and JSON imports type-check the way Node 22's
  type stripping runs them, `noEmit`, `types: []`).
- Checks: `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` passes (TypeScript 6.0.3).

## Wave 0.1 (started 2 December 2026)

- Base: the commit that adds this entry (its parent is P0, cab850e).
- Packages, in parallel: F1a, F1b, F1c, F2a, F2b, F2d. Owned files checked: no path is listed by two packages
  (F1a has `i18n/tests/fixtures/engine/**` and `i18n/tools/lib/**` without `lib/targets/**`; F1b has
  `i18n/tests/fixtures/cldr/**`, `i18n/data/**`, `i18n/package.json`; F1c `i18n/eslint/**` and the apps'
  `eslint.config.js`; F2a `e2e/**`; F2b `supabase/tests/**`; F2d `scripts/`, the two workflows, `.nvmrc`,
  `i18n/legal-pin.json`).
- Each package is reviewed against DESIGN.md before it merges (conductor step 5).
