import type { Response } from "express";

export type DogAvatar = { bytes: Buffer; version: string; mimeType: string };

/** Sends avatar bytes with a version ETag, answering 304 when it matches. */
export function sendAvatar(
  response: Response,
  { bytes, version, mimeType }: DogAvatar,
  ifNoneMatch: string | undefined,
): void {
  const etag = `"${version}"`;
  response.set({
    "Cache-Control": "private, no-cache",
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
  });
  if (ifNoneMatch === etag) {
    response.status(304).end();
    return;
  }
  response.type(mimeType).send(bytes);
}
