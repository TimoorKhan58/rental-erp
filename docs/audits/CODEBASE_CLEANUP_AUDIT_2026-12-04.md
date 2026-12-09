# Codebase Cleanup & Structure Audit — 2026-12-04

Scope: the whole `rental-erp` working folder (tracked and untracked files), source layout,
tooling config, and git hygiene. **Nothing has been changed or deleted yet.**

Overall: the core code is in good shape — strict TypeScript, `tsc` passes clean, 377 test
files, 0 TODO/FIXME, only 2 `any`, one `@ts-` suppression, clear backend layering
(`src/modules/*` = domain / application / infrastructure / presentation). The mess is mostly
**around** the code: leftover working files, build caches, too many phase reports, and a few
duplicated folders.

---

## A. Junk on disk (not in git) — safe to delete

| Item | What it is | Size | Action |
|---|---|---|---|
| `.next-review`, `.next-review2` … `.next-review17` (16 folders) | Old review build caches | ~150 MB each, **~2.5 GB total** | Delete |
| `.next` | Current build cache | ~850 MB | Delete any time; rebuilds itself |
| `.phase35-patches/`, `.phase35-stage/`, `.phase37-patches/`, `.phase37-stage/` | Patch files from Aug work, already merged | small | Delete |
| `.phase36-test-full.txt` | Empty test-run log | 171 B | Delete |
| `.phase70-fix-maint-hook.py` | One-off Python edit script, already applied | 816 B | Delete |
| `body.html` | Saved HTML of a rendered page | 31 KB | Delete |
| `tsconfig.tsbuildinfo` | TS incremental cache (ignored) | 1.2 MB | Delete any time |
| `.qa-screenshots/`, `.qa-auth/storageState.json` | Old QA screenshots and a **saved login session** | 4.6 MB | Delete (the auth file holds a session cookie) |
| Root reports: `LOCAL-BROWSER-UAT-REPORT.md`, `LOCAL-FIRST-READINESS-AUDIT.md`, `LOCAL-FIRST-RUNBOOK-IMPLEMENTATION-REPORT.md`, `QA-ON-SCREEN-TEST-CASES.md`, `QA-REMAINING-TEST-CASES.md`, `REDESIGN-GAP-CHECK.md`, `UX-1A…UX-1E` (5 files) | Untracked work notes | ~130 KB | Move the 2 QA test-case files to `docs/qa/` if still useful; delete the rest |
| `backups/` | 31 DB dumps (Nov 11 → Dec 4) | ~5 MB | Keep the newest 3–5, delete the rest |
| `.claude/launch.json` (modified) | Adds a `design-lab` entry — Design Lab was removed on 2026-11-29 | — | Drop the `design-lab` entry; keep `rentcore-website` |
| Worktree `D:/MT-ERP/rental-erp-phase34-isolation` | Old detached worktree | — | `git worktree remove` |

## B. Clutter tracked in git

1. **85 of 88 local branches and 86 remote branches are already merged** into `main`. Delete them.
2. **`docs/` has 143 files**, of which ~70 are phase-by-phase history
   (`docs/audits/PHASE_30…PHASE_71_*`, `docs/reports/PHASE_34/35_*`). Useful history, but not
   documentation. Suggest moving them all into one `docs/archive/phases/` folder (or deleting —
   git history keeps them anyway).
   Also at the top of `docs/`: `ERP_MASTER_SPEC.md`, `ERP_REMAINING_ROADMAP.md`,
   `MODULE_COMPLETION_PLAN.md`, `PROJECT_COMPLETION_REPORT.md` — review which are still current.
3. **Duplicate runbooks** in `docs/production/`: `DISASTER_RECOVERY.md` exists both at the top
   and in `runbooks/`; `runbooks/RESTORE_BACKUPS.md` is only a pointer to `runbooks/RESTORE.md`.
   Merge into one each.
4. **`prisma/migrations_archive/`** (25 files, pre-baseline migrations). The live
   `migrations/0_baseline` replaced them. Safe to remove from the repo (git history keeps them).
5. **One-off scripts in `scripts/`**: `audit_baseline_migration.py` (Python in a Node repo),
   `qa-dashboard-auth-probe.mjs`, `qa-dashboard-screens.mjs`, `qa-fluid-grid.mjs`,
   `db/corrections/2026-11-11-qa012-reservation-repair.mjs`. Delete or move to `scripts/archive/`.
6. **Dev-only page `src/app/dev/fluid-grid-qa`** ships with the app (blocked outside
   development by `proxy.ts`, but still built). Delete together with `qa-fluid-grid.mjs`.
7. **Empty placeholder folders** under `src/shared/` (`components`, `constants`, `hooks`, `lib`,
   `services`, `types`, `utils` — each only a `.gitkeep`). Remove.
8. **`src/modules/_template/`** — an empty skeleton module (only `.gitkeep`s and empty barrels).
   Keep only if you scaffold new modules from it; otherwise remove.

## C. Structure / code issues (worth fixing for "industry level")

1. **Two parallel homes for shared code.** Top-level `src/config`, `src/constants`, `src/hooks`,
   `src/lib`, `src/types`, `src/services` exist **and** `src/shared/{config,…}`. Only
   `src/shared/config` is real; the other `shared/*` folders are empty. Pick one rule:
   *frontend shared → `src/lib`, `src/hooks`, `src/components`; backend shared → `src/shared`*,
   and write it in `CONTRIBUTING.md`.
2. **Two component layers that overlap.** `src/components/design-system/{feedback,loading,form}`
   and `src/components/{feedback,loading,forms}` both exist and both are imported widely
   (e.g. `components/feedback` by 148 files). Decide which is the public layer, have the other
   be internal, and migrate imports gradually.
3. **`src/services/index.ts`** only re-exports `@/lib/api` — a needless second name. Remove and
   import from `@/lib/api`.
4. **Unused files** (never imported anywhere):
   `src/components/ui/avatar.tsx`, `src/components/ui/scroll-area.tsx`, `src/lib/auth/env.ts`,
   and ~50 unused barrel `index.ts` files (`src/features/index.ts`, most
   `src/modules/*/index.ts` and `*/presentation/index.ts`, `src/config/index.ts`,
   `src/types/index.ts`, `src/hooks/index.ts`, `src/constants/index.ts`, …). Remove the unused
   ones; big "export everything" barrels like `src/features/index.ts` also hurt build speed.
5. **Test files are NOT type-checked.** `tsconfig.json` excludes `**/*.test.ts(x)` and
   `**/tests/**`, so `npm run typecheck` skips all 377 test files. Add a
   `tsconfig.test.json` (or drop the exclude) and run it in CI.
6. **`tsconfig.json` scans junk folders.** `include: ["**/*.ts"]` also picks up
   `.next-review*/` and `.phase37-stage/`; ESLint's ignore list doesn't exclude `.next-*` either,
   so lint is very slow. Add `.next-*/**` to the ESLint ignores and an `exclude` for them.
7. **Redundant path aliases.** Every alias (`@/components/*`, `@/lib/*`, …) is already covered by
   `@/*`. `@/design-system/*` is defined but used 0 times. Keep only `@/*`.
8. **Phase numbers in test file names** (49 files, e.g.
   `dispatch.concurrency.29.application.test.ts`). Rename to describe behaviour
   (`dispatch.concurrency.application.test.ts`).
9. **Very large files** to split later:
   `modules/reporting/infrastructure/repositories/prisma-reporting.repository.ts` (2,235 lines),
   `features/financial-report/pages/operational-list-report-pages.tsx` (1,103 lines).
10. **Unused dependency check:** all runtime dependencies are in use (`shadcn` via
    `globals.css`; `axios` is the base of `src/lib/api`). Nothing to remove here.

## D. Checks run

| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ passes (but see C5 — tests excluded) |
| ESLint | ✅ 0 errors, 53 warnings (34 unused variables, 1 hook dependency, rest minor) |
| `npm audit --omit=dev` | ⚠️ known issues incl. **high** in `axios` (≤1.19.0) and `@modelcontextprotocol/sdk` (pulled in by `shadcn`); moderate in better-auth adapters, `@hono/node-server`. Needs a dependency-update PR |
| TODO / FIXME / HACK | 0 |
| `console.log` outside logger | 0 |
| `any` / `@ts-ignore` | 2 / 1 |
| Test files | 377 (unit, UI, DB) + 3 e2e specs |

## E. Suggested clean-up order

1. **Disk junk (section A)** — no code risk, frees ~3.5 GB.
2. **Git hygiene** — delete merged branches, old worktree.
3. **Docs & scripts tidy (B2–B8)** — one PR.
4. **Config fixes (C5–C7)** — one PR, then run typecheck on tests and fix what it finds.
5. **Structure (C1–C4, C8)** — one PR per item, with tests green after each.
6. **Large file splits (C9)** — later, when touching those areas.
