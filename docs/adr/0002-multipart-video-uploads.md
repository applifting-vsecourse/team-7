# ADR 0002: Upload session videos through the backend

**Status** Accepted

The NestJS backend accepts one multipart file on
`POST /api/dogs/:dogId/sessions/:sessionId/videos`. It authenticates the
handler, checks entitlement and session ownership, enforces upload and queue
limits, and streams the temporary file to a private Supabase bucket. The worker
validates and transcodes the contents after admission. The backend still
authorizes playback and issues a signed download URL.

This supersedes the direct video upload flow in
[ADR 0001](0001-private-media-storage.md). Multipart uploads use backend
bandwidth and temporary disk space. They let the backend enforce admission
before a video enters the processing queue. See the [video API and worker
documentation](../exercise-videos.md).
