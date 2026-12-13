# ADR 0005: Verify changes before deployment

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

Several people and coding agents change the same monorepo. A broken change on
`main` is deployed automatically, so problems have to be caught before the
merge and before the deployment.

## Decision

The CI workflow runs on pull requests and pushes to `main`. It checks
formatting, linting and types, runs the Vitest suites and builds both apps. It
then applies migrations and seed data to a PostgreSQL service before running
Playwright end-to-end tests. A PostgreSQL integration suite that runs before
Vitest is planned in [#184](https://github.com/applifting-vsecourse/team-7/pull/184).

The deployment workflow runs only after a successful CI run for a push to
`main`.

## Consequences

- A failed gate is visible on the commit or pull request and blocks deployment.
- Run `pnpm check` for local lint and type checking, and `pnpm check-all` for
  the local gate including tests, builds and formatting.
- The end-to-end stage also needs the database and application services, so it
  runs only in CI.
