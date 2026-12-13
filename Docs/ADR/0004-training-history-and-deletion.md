# ADR 0004: Preserve training history when removing plan or library entries

- **Status:** Accepted. Enforcement for library deletion is tracked in
  [#155](https://github.com/applifting-vsecourse/team-7/issues/155).
- **Date:** 2026-12-13

## Context

Handlers record results, notes, measurements and videos for training sessions.
That history is the product's value and cannot be recreated. Plan and library
entries change often, so removing one must not remove the history recorded
against it.

## Decision

Unassigning work from a dog's plan removes future unfinished sessions and keeps
recorded history. Archiving a dog hides it from active planning and retains its
data for restoration. An explicit session deletion is soft and supports undo.
Video deletions hide the video and retain its job until storage cleanup
succeeds.

Library deletion must preserve sessions with recorded results, notes,
measurements or videos. It either rejects the deletion with a conflict while
dependent history exists, or archives the library entry and keeps its
references intact.

Account and permanent dog deletion are explicit data-removal actions. Video
jobs whose parent is deleted remain available to the worker for storage
cleanup.

## Consequences

- No relation from library or plan items to history uses `onDelete: Cascade`.
- The current library cascade can still remove historical sessions.
  [#155](https://github.com/applifting-vsecourse/team-7/issues/155) tracks the
  database and application changes needed to enforce this decision.
