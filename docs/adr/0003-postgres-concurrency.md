# ADR 0003: Enforce concurrent writes in PostgreSQL

**Status** Accepted

Transactions that read and modify subscription quotas acquire a row lock on the
account before reading entitlement or counting usage. This serializes quota
decisions across dogs, disciplines and backend replicas. Free-plan goal
reconciliation runs under that lock when the handler chooses a dog or calls
`POST /api/users/me/subscription/reconcile-goals`.

Dog-plan selection uses Serializable transactions and retries serialization
conflicts. Unique constraints protect catalog copies and exercise occurrence
times. Video admission uses a transaction-scoped advisory lock and a partial
unique index for occupied session slots. A separate advisory lock lets only one
worker process video jobs at a time.

Keep transaction boundaries around the check and corresponding writes. The
database arbitrates races between replicas. Unit tests cover application
decisions and error handling, while tests against PostgreSQL can exercise lock,
constraint and transaction behavior.
