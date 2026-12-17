# AGENTS.md

Operational entry point for any agent (Claude Code, Codex, Cursor) and for anyone joining the project. It is an **index**: it points to where things live and does not repeat them. It grows only from observed difficulty (`close-feature` proposes new lines; the human chooses).

<!-- Sections marked [STACK] are filled by the project's stack pack (built in F00). -->

## Project

- Product: SavePoint. PRD in `docs/PRD.md`, feature status in `docs/prd_progress.json`.
- Stack: TypeScript ~6.0 (7 not yet supported by typescript-eslint; architecture/TD-03 revision), React ^19.3 + Vite ^8.4 SPA, vite-plugin-pwa ^2.0, React Router ^8.5, TanStack Query ^5.108, Tailwind CSS ^4.3; Vercel Functions (Node.js 24) in `/api`; Supabase (Postgres + Auth with Google + RLS) via @supabase/supabase-js ^2.120, SQL migrations with Supabase CLI ^3.5. No ORM.
- Architecture: `docs/architecture.md`; decisions in `docs/decisions/technical-decisions-architecture.md`; ADRs in `docs/adrs/`.

## Language

<!-- Set by /start-project. Applies to every agent and skill in the project. -->
- Conversation with the user (questions, interviews, summaries, chat reports): **Portuguese (pt-BR)**
- Generated documents (PRD, architecture, specs, contracts, decisions, ADRs, reports): **Portuguese (pt-BR)**
- Commit messages: **English**, always (see `.claude/skills/_shared/commit-format.md`).
- Technical terms, code identifiers, commands and paths stay as they are.

## Working mode

<!-- Set by /start-project. -->
- Path: **full** (`short`: `docs/plan.md` and `/build`; `full`: PRD and `/feature`).
- Depth: **normal** (how much discussion architecture, spec and research decisions get).
- Human check: **essential** (what the human check shows in the chat; the full script always goes to the file).
- Integration: **develop** (`develop`: features merge into `develop` and `/release` promotes to `main`; `trunk`: features merge into `main`).
- Remote: **pr** (`pr`: the feature merge text becomes the pull request body).

## Workflow (ai-dev-kit)

**Any request, in any words: the `request` skill.** It works out the situation and does the work at the right size. To lead a project stage by stage: `/start-project`.

**Short path** (small projects): `docs/plan.md` holds the rules and deliveries; `/build` plans, builds the next delivery or makes a change, in one session and without role agents. The rest of this section does not apply.

**Full path:** it leads, pausing between steps: analyst (`/prd-writer`) → architect (`/architect`, project decisions and their ADRs) → refinement → **F00 Project base** (tooling and environment, approved as one proposal document).

The unit of work is the **PRD feature** (F00, F01, F02...). **One feature at a time: `/feature`**, one session for the spec and a new one to build and close (no argument = next feature ready to start). It creates the branch and leads, pausing between steps: research (if a technical choice is open) → spec, plan and contract → tests first (tester), implementation (developer), contract evaluation and code review, fixes → human check → `close-feature` (merge into the integration branch, `done`).

- Where the project stands and what to run next: `/status`.
- Change something already decided: `/decide "<what changed>"`.
- Cut a version: `/release` (full regression, changelog, version tag, merge into `main` after human approval).

## Where things live

| What | Where |
|---|---|
| Short path: rules, deliveries, choices | `docs/plan.md` |
| Record of each change | `docs/changes/` |
| PRD and status | `docs/PRD.md`, `docs/prd_progress.json` |
| Architecture (HLD + diagrams) | `docs/architecture.md` |
| Technical decisions (per feature or `project`) | `docs/decisions/technical-decisions-<slug>.md` |
| ADRs | `docs/adrs/ADR-NNNN-<slug>.md` |
| Feature spec, plan, contract, reports | `docs/F0x-<name>/` (`eval-report-*`, `review-report-*`, `orchestration-*`, `human-check-*`) |
| Technical debt (non-blocking findings, accepted shortcuts) | `docs/tech-debt.md` |
| Coding guideline | `stack/skills/project-guideline/` (read there; no installed copy) |
| Changelog | `CHANGELOG.md` (written by `/release`) |

## Inviolable rules

- **Decided decisions are constraints.** Do not contradict a TD in `docs/decisions/`; if you must, stop and ask (the path is `/decide`).
- **Business rules have numbers** (`docs/plan.md` or `docs/rules.md`), and the number is in the name of their tests. Never erase or bend one of those tests to make a change fit: ask.
- **Do not change the harness**: `.claude/` (settings, hooks, skills, agents) and existing gate files (git hooks, CI, lint and architecture configs). A hook blocks it; do not work around it. Ask the human.
- **`done` only through `close-feature`**, after the human check (short path: only after the user approved the delivery). Never set `done` by hand.
- **Done means verifiable**: run the gates, start the environment and show the evidence before saying something is finished.
- Commits follow `.claude/skills/_shared/commit-format.md`. Never `--no-verify`, never rewrite history (`--force`, `reset --hard`).
- Do not create temporary files in the project root.

## Shell and tools

Every shell command that is not on the allow list stops the work for a human approval. Keep commands simple and predictable:
- **Read and search with the file tools** (Read, Grep, Glob), never with `cat`, `head`, `tail`, `sed -n`, `grep`, `find` or `ls` through the shell. **Edit with Edit or Write**, never with `sed -i`, `echo >` or `tee`.
- **Run commands from the project root.** The shell already starts there: no `cd`. When another folder is needed, use the command's own option (`git -C <dir>`, `npm --prefix <dir>`).
- **Group independent calls** in one message. A chain of commands is approved only if each part is; avoid inline variable assignments and inline scripts (`python -c`, `node -e`).
- **Prefer the project's scripts** (`npm run ...`, see Quality gates and Environment): they are on the allow list. A helper script you need goes in the session's scratchpad and runs as `node <file>`.
- **Anything that can hang runs with a timeout**, and you stop what you started.

## Environment

- Start: `npm run env:start` (local Supabase stack of the current branch + the app in the background); app at `http://127.0.0.1:5173`, or the port the command prints when 5173 is taken.
- Stop: `npm run env:stop`. Reset the local database: `npm run env:reset`. State: `npm run env:status`.
- Switching branches and running `env:start` recreates the local database with that branch's migrations and seed (previous local data is lost).
- Health: `/api/health` on the app URL (200 `{ app, db }` when the database answers, 503 when it does not).
- Published app: https://save-point-ai.vercel.app (Vercel deploys `develop` as production, plus a preview per pull request). Public health URL: https://save-point-ai.vercel.app/api/health.
- Test user (seed, local only): `dev@savepoint.local` / `savepoint-dev`.
- Requires Docker running. Ports and local keys live in `.env.local` (generated, not versioned); defaults in `.env.example`. The generated Supabase config is in `.local/supabase/` (use `--workdir .local/supabase` with the Supabase CLI).
- Run the Supabase CLI only through the env scripts (`npm run env:start`, `npm run env:reset`, `npm run env:status`) or from `.local/supabase` (`--workdir`): from the project root it reads `.env.local`, aborts on any invalid line and treats `SUPABASE_*` values as config overrides (F00: env:start failures and stale ports).
- Changes under `[auth]` in `supabase/config.toml` (hooks, providers) apply only after `npm run env:stop` then `npm run env:start`; `env:reset` does not restart Auth (F01: sign-up hook not active).
- New migration: create the file directly in `supabase/migrations/<timestamp>_<name>.sql`; `npx supabase migration new --workdir .local/supabase` writes into the copy that `env:start` wipes and recopies (F04: the file had to be recreated by hand).
- `db:check-migrations` reads one line at a time: a legitimate `delete from` (even inside a function body) gets the owner's `-- destructive-approved: <why>` line; never split the statement over lines to dodge it (F04: H-01).
- Cloud migrations: applied by CI (`.github/workflows/migrations.yml`) on every push that changes `supabase/migrations/`, with the `SUPABASE_DB_URL` secret; nobody runs `supabase db push` by hand. A migration that can lose data needs the owner's `-- destructive-approved: <why>` line (`npm run db:check-migrations`). The CLI's `db push` without `--db-url` or `--remote` targets the local stack.
- Vercel: `VITE_*` variables are baked in at build time; after creating or changing one, Redeploy the deployment of the right branch (F01: preview built without them failed with a ZodError).
- Production build checks (PWA, service worker): `npm run build`, then `npx vite preview --port <free port> --strictPort` (4173 may be held by Vite's lock), with a timeout, and stop the preview when done (F02: a preview on 4180 was left running).
- `env:start` failing to start Postgres on a port nothing listens on: another program is using it as an outgoing port, which the script does not detect. Close that program and run it again (F17: Spotify on 54322).
- Never print the contents of `.env.local`, not even filtered: it holds secrets. `node .claude/hooks/env-names.js` lists the variables, which are filled, and the harmless values (ports, flags, local addresses); a hook blocks the rest (F17: two secrets leaked into the session output).
- Machine-specific settings (ports, paths) live in untracked env files, never in decisions or tracked files.
- The app started by `env:start` reloads `api/` modules on save (Vite SSR): a fix in a function needs no restart, and a restart may recreate the local database (F06: restarted for nothing after H-01).

## Quality gates

- **`node .claude/check.mjs`: whether the work can be delivered.** Everything below plus secrets and dependencies; the pull request runs the same. What it runs is in `.claude/check.json`.
- `npm run check`: typecheck, lint (zero warnings), dependency-cruiser, knip, unit, integration and e2e tests, build. Integration and e2e need `npm run env:start` running. Use the existing gates; do not create parallel validation.
- `npm run check:fast`: the same without test suites and build.
- `npm run check:commit`: production types (app and api), dependency-cruiser, lint (test files without type-aware rules) and Prettier; it is what the pre-commit hook runs, so tests can be committed before the code they test.

## Code

- Before writing, fixing or reviewing code, read `stack/skills/project-guideline/SKILL.md` (update it with `/guideline update`). Decided TDs win over it.
- Layers in `src/`: `app` → `pages` → `ui` / `data` → `domain`; `lib` generic. `src/ui` imports only `ui` and `lib` (not `domain`: pass plain values or keys from the page); `data` and `pages` import `domain` (F02: a review asked `ui` to import a domain type, which the gate forbids). `domain` is pure (no React, Supabase or fetch). `api/` imports only `api/`, `shared/` and `src/domain`; app↔api contracts in `shared/`. Enforced by dependency-cruiser (`.dependency-cruiser.cjs`).
- `/api` functions: one file per function in `api/`, shared code in `api/_lib/`; no database access except `health` and `keepalive`; no `service_role` key in `src/` or `api/` (lint).
- Environment: `process.env` only in `api/_lib/env.ts`, `import.meta.env` only in `src/data/env.ts` (lint).
- Database: SQL migrations in `supabase/migrations/` (see Environment for how to create one); every table with an owner and RLS; generated types in `src/data/database.types.ts` (`npm run db:types`).
- Colors, fonts, spacing, radius and shadows only through the tokens of `src/ui/theme.css` (lint rejects raw colors elsewhere).
- Tool config files at the root are `.mjs`, not `.ts`: a root `.ts` is outside every tsconfig project and type-aware lint rejects it (F02: `pwa-assets.config.mjs`).
- Aliases: `@/` = `src/`, `@shared/` = `shared/`. Configuration: `tsconfig.*.json`, `eslint.config.js`, `.prettierrc`, `knip.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`.

## Tests

- Browser navigation and validation: Playwright (Chromium); screenshot with `npm run browser:shot -- /path` (saved in `.local/shots/`).
- Unit next to the code (`*.test.ts(x)`, Vitest project `unit`, jsdom); integration in `tests/integration/` (project `integration`, serial); e2e in `tests/e2e/`; factories in `tests/factories/`; fixtures in `tests/fixtures/`; helpers in `tests/support/`.
- SQL/RLS integration uses a disposable `test_<random>` database per run (`tests/support/scratch-db.ts`); integration through `supabase-js` uses the local stack with accounts created and deleted by `createTestUser`.
- External sources (IGDB, HLTB, scores) are mocked with MSW in tests; never called for real in the gates.
- MSW 3 renamed `onUnhandledRequest` to `onUnhandledFrame`; the old name fails `tsc` and is silently ignored at runtime (unmocked requests reach the network).
- An e2e that moves `page.clock` past the JWT lifetime sees freshly renewed tokens as expired: the server issues `exp` from its real clock (local `jwt_expiry` 3600). Compare `expires_at` with the runner's `Date.now()`, not the page's (F02: E2E-OFFLINE-01 dispute).
- A spec or helper that does not compile (e.g. a SyntaxError in `tests/support/`) makes Playwright print "No tests found" instead of failing; check the test count when proving red (F03: `games-db.ts` redeclared `row` and the whole add-game suite never loaded).
- A scratch-db test that rebuilds an earlier schema state excludes the target migration **and every later one** (`createScratchDb({ exclude })`), because a later migration may redefine what the target creates (F04: `undo_completion` redefined, SVC-HIST-02 broke).
- `check:commit` lints test files without type-aware rules, so a test can pass the commit hook and fail `check:fast` (e.g. `no-unnecessary-type-assertion`); run `npm run check:fast` before handing tests over (F04: test dispute 2).
- The loading fallback has its own `h1`: an e2e that measures the title (font, size, position) first waits for the screen's final title (F17: flaky font test in `titles.spec.ts`).
- The UI-LAYOUT-03 Tab audit (`auditControls` in `tests/e2e/add-game.spec.ts`) requires every visible `button` to be reachable by Tab; a composite widget with roving tabindex uses `div` with a `role`, not `button` (F03: platform chips).
- On the phone, Configurações, Adicionar jogo and the Detalhe have no bottom navigation or "+": an e2e that measures them goes to a tab first (F05: UI-LAYOUT-01 timed out).
- A tab's `h1` comes from the tabs layout and shows while the list is still loading: wait for the list's own content with a retrying assertion (`toHaveText`), never `evaluateAll` right after the title (F10: the platform chips were read as an empty list).
- Platform names contain one another ("Switch" matches "Switch 2"): look them up with `exact: true` (F10: strict mode violation in `completed.spec.ts`).
- Metacritic puts a second page with the same name at `<slug>-<year>` and names the older one "Name (YYYY)" in its JSON-LD; a source fixture with one plain game (Hades) hides both. When changing a source adapter, add a fixture for the odd case (F06: H-01 and H-02 passed every gate and were found on the real site).

## Gotchas

<!-- Filled from observed errors. One line per gotcha. -->
- Run Vitest with an upper-case drive letter (`D:\...`); from `d:` every suite fails with "Cannot read properties of undefined (reading 'config')".
- Scripts use LF line endings (`.gitattributes` takes care of it).
- Relative imports in `api/`, `shared/` and `src/domain/` end in `.js` (`./env.js`, even though the file is `env.ts`): Vercel does not bundle the functions and Node refuses the import without it. Locally everything works, so check `/api/health` on the published app after a deploy (found after F17: every function answered 500 since F00).
- Start the app only through `npm run env:start`, never `npx vite` or a dev server directly in the agent's shell (the command does not return).
- A clone where `prepare` did not run commits without gates: `npm run env:start` checks the git hooks and activates them.
- Hooks block any shell command whose text contains the `.claude/` path; write files that mention it with the Write tool.
- In Git Bash, `npm run browser:shot -- /` rewrites `/` into a Windows path; use PowerShell or prefix `MSYS_NO_PATHCONV=1`.
