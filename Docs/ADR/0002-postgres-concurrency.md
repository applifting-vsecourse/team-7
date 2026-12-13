# ADR 0002: PostgreSQL concurrency for quota changes

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

Free accounts can have one non-archived dog and two in-progress goals for their
active dog. Those limits depend on counts across rows. Concurrent writes can
both see space under the limit and then insert separate rows. Replacing a dog's
plan selection also has to behave as a single operation across its assignments.

## Decision

Quota-changing transactions that use the shared subscription lock acquire
`SELECT ... FOR UPDATE` on the account's `user` row before reading access or
usage. The row exists for every account, even before a subscription or a dog
exists. For dog creation, PostgreSQL's default Read Committed isolation gives
the waiting transaction a fresh snapshot for its quota reads after the first
transaction releases the lock. Other accounts can proceed independently.
[PostgreSQL transaction isolation](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED)

Dog selection writes take the same account lock and also use Serializable
isolation. The lock coordinates them with other account quota changes. Serializable
protects the multi-row read and write sequence so concurrent saves cannot commit
a merged selection. A waiting transaction can have acquired its Serializable
snapshot before the lock was released. PostgreSQL can then reject a conflicting
write or commit, so the service retries the entire transaction with a fresh
snapshot. Selection reads, which also cover archived dogs, change no quota and
skip the account lock. [PostgreSQL Serializable isolation](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-SERIALIZABLE)

The service recognizes Prisma's `P2034` and the driver's
`TransactionWriteConflict` cause, retries up to four times with jitter, and
returns HTTP 409 if contention persists. Each retry reruns the quota checks.
When the first goal assignment takes the last slot, the other request returns
HTTP 403 with `goalLimit` and its attempted write rolls back.
[Prisma transaction retries](https://www.prisma.io/docs/orm/fundamentals/transactions#transaction-timing-issues)

## Verification

CI runs the Vitest PostgreSQL suite after applying migrations. It queues two
real HTTP requests behind the account row lock for dog creation and goal
assignment, then checks the responses and committed rows. It also checks that
the database rejects a partially populated result measurement.
