# ADR 0004: Preserve training history when removing plan or library entries

**Status** Accepted for plan removal. Library deletion enforcement is tracked in
[BE-1](https://github.com/applifting-vsecourse/team-7/issues/144).

Unassigning work from a dog's plan removes future unfinished sessions and keeps
recorded history. Archiving a dog hides it from active planning and retains its
data for restoration. An explicit session deletion is soft and supports undo.
Video deletions hide the video and retain its job until storage cleanup
succeeds.

Library deletion must preserve sessions with recorded results, notes,
measurements, or videos. The intended behavior is to reject deletion with a
conflict while dependent history exists, or archive the library entry and keep
its references intact. The current library cascade can still remove historical
sessions. BE-1 tracks the database and application changes needed to enforce
the decision.

Account and permanent dog deletion are explicit data-removal actions. Video
jobs whose parent is deleted remain available to the worker for storage
cleanup.
