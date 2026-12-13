import { BadRequestException, PayloadTooLargeException } from "@nestjs/common";
import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { PrismaService } from "@/core/prisma/prisma.service";
import { AVATAR_UPLOAD_LIMIT } from "./avatars.constants";
import { DogAvatarsService } from "./avatars.service";

it("preserves valid image bytes and allocates a fresh avatar version", async () => {
  const service = new DogAvatarsService(mockDeep<PrismaService>());
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGN0AAAAASUVORK5CYII=",
    "base64",
  );
  const first = await service.prepareAvatar(png);
  const second = await service.prepareAvatar(png);
  expect(first.avatar).toEqual(new Uint8Array(png));
  expect(second.avatarVersion).not.toEqual(first.avatarVersion);
});

it("rejects oversized or unrecognized bytes", async () => {
  const service = new DogAvatarsService(mockDeep<PrismaService>());
  await expect(
    service.prepareAvatar(Buffer.alloc(AVATAR_UPLOAD_LIMIT + 1)),
  ).rejects.toBeInstanceOf(PayloadTooLargeException);
  await expect(
    service.prepareAvatar(Buffer.from("plain text")),
  ).rejects.toBeInstanceOf(BadRequestException);
});
