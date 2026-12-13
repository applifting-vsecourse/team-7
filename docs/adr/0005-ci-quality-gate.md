# ADR 0005: Verify changes before deployment

**Status** Accepted

The CI workflow runs on pull requests and pushes to `main`. It checks
formatting, linting and types, runs unit and integration tests, and builds both
apps. It then applies migrations and seed data to a PostgreSQL service before
running Playwright end-to-end tests. A failed gate is visible on the commit or
pull request, and the deployment workflow runs after successful CI on
`main`.

Run `pnpm check` for local lint and type checking. Run `pnpm check-all` for
the local gate including tests, builds and formatting. The CI end-to-end
stage also needs the database and application services.
