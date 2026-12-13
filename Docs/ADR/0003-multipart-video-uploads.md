# ADR 0003: Upload training session videos through the backend

- **Status:** Accepted. Supersedes the direct video upload flow in
  [ADR 0001](0001-private-media-storage.md).
- **Date:** 2026-12-13

## Context

[ADR 0001](0001-private-media-storage.md) lets browsers upload media directly to
Supabase Storage with signed upload URLs. Training session videos need checks
before a file enters the processing queue: Plus entitlement, ownership of the dog
and session, a limit of three videos per session, file size and type, and a
bound on concurrent uploads and queued jobs. A direct upload reaches storage
before the backend can apply these limits.

## Decision

The NestJS backend accepts one multipart file on
`POST /api/dogs/:dogId/sessions/:sessionId/videos`. It authenticates the
handler, checks Plus entitlement and session ownership, enforces the upload and
queue limits, and streams the temporary file from disk to a private Supabase
bucket. A worker in the backend process validates and transcodes the contents
after admission.

Playback is unchanged from ADR 0001: the backend authorizes the request and
issues a short-lived signed download URL. See the
[video API and worker documentation](https://github.com/applifting-vsecourse/team-7/blob/main/docs/exercise-videos.md).

## Consequences

- The backend enforces admission before a video enters the processing queue.
- Uploads consume backend bandwidth and temporary disk space.
- Images and other media can still follow the direct upload flow of ADR 0001.
