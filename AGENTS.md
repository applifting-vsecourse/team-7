# TrainLoop

Training planner and log for dog handlers (Czech-first, English supported). Handlers replace notebooks with a plan per dog → discipline → goal → exercise, a weekly calendar, structured results (successful attempts out of total) and a progress history. Product context: `Docs/lean-canvas-mvp.md` and `Docs/lean-canvas.md` on the `docs` branch.

pnpm monorepo with two apps.

- `apps/backend` — NestJS + Prisma + Postgres. Auth: BetterAuth (mounted at `/api/auth/*`, treat as a black box). API docs: Swagger at `/api/docs`. Layout: `src/core` (infrastructure), `src/shared` (cross-module), `src/modules/<feature>` (controllers, DTOs, domain).
- `apps/frontend` — React 19 + Vite + TanStack Router/Query, Tailwind 4 + HeroUI v3, `ky` + `zod` API client. Feature folders under `src/features/`.

New features follow the `events` pattern: Prisma model → seed → service → DTO-validated controller (owner taken from the session) → zod schema → TanStack Query options → components.

**Before writing or changing any UI, read [`DESIGN.md`](DESIGN.md).** It is a contract, not a suggestion — it exists to stop generated screens drifting into generic nested cards.

## Commands

- `pnpm dev` — everything: env files, Postgres (Docker), migrate, seed, both dev servers
- `pnpm check` — lint + type-check
- `pnpm check-all` — lint + type-check + tests + build + format check (same as CI, except the PostgreSQL integration suite, which skips without `DATABASE_URL`; see README)
- `pnpm test` — backend + frontend tests (vitest); add `--project backend` or `--project frontend` to select one app
- `pnpm test:watch` / `pnpm test:cov` — watch tests / generate workspace coverage
- `pnpm backend prisma:migrations:run` — create/apply migrations after schema changes

Linting is oxlint, formatting is oxfmt.

## Conventions

Deliberately sparse — this file grows as the team learns what it expects from generated code. Add rules here when you find yourself repeating the same review feedback.

### Verification

- At the end of every change, run `pnpm check`.
- If you added or modified tests, also run `pnpm check-all`.
- Fix any failures caused by your changes before finishing. Report any remaining failures.

### Delegate to cheap subagents (Claude Code)

Project subagents in `.claude/agents/` keep long output out of the main context and run on cheaper models. They return only the result:

- `verifier` (Haiku): runs `pnpm check` / tests / `check-all` and returns `PASS`, or the failures as `path:line` lines.
- `ui-snapshot` (Haiku): screenshots a page or dialog from the running app (desktop + phone) and returns the PNG paths.
- `design-reviewer` (Sonnet): checks a UI diff against `DESIGN.md` and returns up to 10 violations, or `OK`.

Use them instead of reading full command output or re-reading the design contract in the main session. Give them exact file paths and the screens to capture, so they don't have to explore.

### UI controls come from HeroUI

Import controls directly from `@heroui/react` and use HeroUI v3 compound APIs (`Alert.Content`, `Avatar.Fallback`, `Dropdown.Menu`). What you remember about HeroUI v3 is likely wrong: check the docs before introducing a component. Claude Code: use the `heroui-react` skill / MCP. Other agents: read [`HEROUI.md`](HEROUI.md), a generated index of the docs in `.heroui-docs/react` (gitignored; if the folder is missing, tell the developer the docs are missing and give them the command `pnpm docs:heroui`; never run it yourself). Don't hand-roll a control the kit already has.

Style with the kit's defaults and semantic tokens from `@heroui/styles` (see `apps/frontend/src/styles/global.css`). Don't override the kit's own styling — shadows, borders, radius, field and focus tokens — to match a personal preference; change a token in `global.css` if the design genuinely calls for it. Inter is the primary font; `font-lily` is for selected decorative text such as the logo.

Use `onPress` / `isDisabled` / `isPending` for buttons. Button-looking navigation is a HeroUI `Link` or a TanStack Router `Link` styled with `buttonVariants`, so it remains an anchor. Forms compose `Form`, `TextField`, `Label`, `Input`/`TextArea`, and `FieldError` with React Hook Form controllers and Zod; put the controller ref on the input for invalid-field focus.

`ThemeController` above the router owns a single native HeroUI `useTheme` instance. The menu consumes its shared state, defaults to System, and persists preferences under `heroui-theme`.

### Localization

Czech is the default language, English the second. Every user-visible string goes through i18next (`useTranslation`, typed selectors: `t(($) => $.auth.signIn)`) with matching keys in `src/i18n/cs.json` and `src/i18n/en.json`; never hardcode UI text. Strings produced outside components (zod schemas, errors) are declared in `src/i18n/messages.ts` and translated at render time. Keys are camelCase. The `lng` search param selects the language and must be retained across navigation.

### Frontend state management

TanStack Query for server state (fetching, caching, mutations, refetching). Jotai for shared client state such as selected dog IDs, filters and UI preferences; keep atoms in the feature's `atoms/` directory. State used by one component stays in React state. Don't copy query results into atoms.

### Backend layers

- A controller validates the input, calls one service method and returns its result. It never imports Prisma or opens a transaction. Business rules and calculations live in `domain/` as pure functions with their own spec. Use `apps/backend/src/modules/events` as the reference.
- Never return a Prisma model. Select the fields explicitly or map to a response DTO. Every endpoint declares `@ApiOkResponse({ type })` and a return type.
- An error the client must tell apart carries a `code`, like `subscriptionRequired`. Don't make the frontend guess from the status.
- A GET never writes. The one exception is `GET /api/users/me/subscription`, which pauses goals over the Free limit (team ADR 0006 on the `docs` branch).
- A rule ("never the same exercise twice at the same time for a dog", Free limits) lives in one function that every write path calls, and in a database constraint where possible.
- Data the handler recorded (results, notes, measurements, videos) is never deleted as a side effect. No `onDelete: Cascade` from library or plan items to history. Deleting something with history answers 409 or archives it.

### Frontend structure

- A feature imports only itself, `auth` and shared code (`src/entities`, `src/components`, `src/lib`, `src/hooks`). Keep workflows in the feature that owns them. Compose features in the route with props, or inject a narrow context for actions used deep in the tree.
- Use `src/entities/<domain>` for reusable business data, queries, domain rules and representations such as `DogAvatar`. Keep shared form controls and component contracts in `src/components`. A second consumer alone is insufficient reason to move a workflow into entities.
- One component per file. Past ~100 lines, split: helpers into pure functions, state and mutations into a hook, visual parts into their own components.
- Give each write a named hook in `hooks/` and define the endpoint and request body in `api/`. Components pass action data such as `assignGoal.mutate({ goalId })` and never import the API client, call request functions, or use `useMutation` directly. Keep generic helpers such as `useDogProfileMutation` internal to the hooks.
- Invalidate only the queries the write affects. Reuse `xxxQueryOptions(...).queryKey` or the query's exported key factory for a group of related queries.
- Every response is parsed with zod. No `.json<T>()` casts.
- A dialog with unsaved input asks before closing, or keeps the draft.

### Frontend tests

Frontend tests mock the network with MSW (`src/test/msw.ts`), never `@/lib/api-client`, so responses go through the zod schemas.

### The app is already running

Assume the dev servers are up. If something is listening on the app's ports, that is this application: use it. Don't start a second instance, don't restart it, don't run `pnpm dev`.

Don't reach for the browser to check your own work. Tests and type-checks are the evidence; open the running app when asked to, not on your own initiative.
