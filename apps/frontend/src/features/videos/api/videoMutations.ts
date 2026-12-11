import { api } from "@/lib/api-client";

import { videosPath } from "./videosQueryOptions";

export async function uploadVideo(
  dogId: string,
  sessionId: string,
  file: File,
) {
  const body = new FormData();
  body.set("file", file);
  // ky's progress reporting streams requests, which fails on local HTTP/1.1.
  await api.post(videosPath(dogId, sessionId), { body, timeout: 120_000 });
}

export async function removeVideo(
  dogId: string,
  sessionId: string,
  videoId: string,
) {
  await api.delete(
    `${videosPath(dogId, sessionId)}/${encodeURIComponent(videoId)}`,
  );
}
