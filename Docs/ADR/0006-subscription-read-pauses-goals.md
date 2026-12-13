# ADR 0006: Reading the subscription pauses goals over the Free limit

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

A Free account can have `FREE_GOAL_LIMIT` (two) goals in progress for its
active dog. An account goes over the limit when Plus or a trial ends or when
the handler chooses a new active dog. Choosing a dog is a write and pauses the
goals there. The end of Plus is only a date (`paidUntil`, `trialEndsAt`); no
event fires when it passes.

A client-called reconciliation POST was tried and removed. It made the limit
depend on every client remembering to call it.

## Decision

`GET /api/users/me/subscription` (`SubscriptionService.current`) deliberately
pauses the in-progress goals of the active dog when a Free account is over
`FREE_GOAL_LIMIT`. It pauses all of them, not only the excess.

The read first checks the counts without writing. Only when the account is over
the limit does it open one transaction, take the account lock from
[ADR 0002](0002-postgres-concurrency.md), check the counts again and pause the
goals. The response carries `pausedGoals`, the number of goals that this
request paused.

## Consequences

- This is an explicit exception to the project rule "A GET never writes". It is
  the only one.
- The write is idempotent. After one pause the count is within the limit, so
  repeated reads and prefetches change nothing and return `pausedGoals: 0`.
- The limit holds for every client that reads the subscription, without a
  separate call.
- `pausedGoals` above zero tells the UI to notify the handler.
