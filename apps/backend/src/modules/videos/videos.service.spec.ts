import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { VideoStorageService } from "./video-storage.service";
import { VIDEO_MAX_BYTES, VIDEO_QUEUE_LIMIT } from "./videos.constants";
import { VideosService } from "./videos.service";

// Container signatures only: full media validity remains the worker's job.
const mp4Header = Buffer.from(
  "000000186674797069736f6d0000000069736f6d6d703432",
  "hex",
);
const movHeader = Buffer.from(
  "0000001466747970717420200000000071742020",
  "hex",
);

// Use the same mocked client inside short admission transactions.
describe("training session video uploads and ownership", () => {
  const prisma = mockDeep<PrismaService>();
  const storage = mockDeep<VideoStorageService>();
  const service = new VideosService(prisma, storage);
  let directory: string;
  let file: Express.Multer.File;

  beforeEach(async () => {
    vi.resetAllMocks();
    directory = await mkdtemp(join(tmpdir(), "video-service-test-"));
    const path = join(directory, "upload");
    await writeFile(path, mp4Header);
    file = {
      path,
      size: mp4Header.length,
      mimetype: "video/mp4",
    } as Express.Multer.File;
    prisma.dog.findFirst.mockResolvedValue({ id: "dog" } as never);
    prisma.scheduledExercise.findFirst.mockResolvedValue({
      id: "session",
      exerciseId: "exercise",
    } as never);
    prisma.$transaction.mockImplementation((async (
      callback: (tx: PrismaService) => Promise<unknown>,
    ) => callback(prisma)) as never);
    prisma.video.count.mockResolvedValue(0);
    prisma.video.findMany.mockResolvedValue([]);
    prisma.video.create.mockImplementation((async ({
      data,
    }: {
      data: object;
    }) => ({ id: "video", createdAt: new Date(0), ...data })) as never);
    prisma.video.updateMany.mockResolvedValue({ count: 1 });
  });
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("persists a durable raw object before making the job pending, and removes the local upload", async () => {
    const result = await service.upload("user", "dog", "session", file);
    expect(result).toMatchObject({ id: "video", status: "pending" });
    expect(prisma.video.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user",
        dogId: "dog",
        sessionId: "session",
        status: "uploading",
      }),
    });
    expect(storage.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^raw\/[\da-f-]+$/),
      file.path,
      "video/mp4",
      expect.any(AbortSignal),
    );
    expect(prisma.video.updateMany).toHaveBeenCalledWith({
      where: {
        id: "video",
        status: "uploading",
        dogId: "dog",
        sessionId: "session",
      },
      data: { status: "pending" },
    });
    expect(storage.upload.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.video.updateMany.mock.invocationCallOrder[0],
    );
    // Counted for product analytics only once the upload has succeeded.
    expect(prisma.analyticsEvent.createMany).toHaveBeenCalledWith({
      data: [{ type: "video_uploaded", actorHash: expect.any(String) }],
    });
    await expect(readFile(file.path)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it.each([0, VIDEO_MAX_BYTES + 1])(
    "rejects size %i and removes the temporary upload",
    async (size) => {
      await expect(
        service.upload("user", "dog", "session", { ...file, size }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.upload).not.toHaveBeenCalled();
      await expect(readFile(file.path)).rejects.toMatchObject({
        code: "ENOENT",
      });
    },
  );

  it("does not accept a missing file", async () => {
    await expect(
      service.upload("user", "dog", "session"),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.video.create).not.toHaveBeenCalled();
  });

  it.each(["", "application/octet-stream", "video/quicktime"])(
    "accepts MOV bytes with declared MIME %j and stores the detected type",
    async (mimetype) => {
      await writeFile(file.path, movHeader);
      await service.upload("user", "dog", "session", {
        ...file,
        mimetype,
        originalname: "clip.MOV",
        size: movHeader.length,
      });
      expect(storage.upload).toHaveBeenCalledWith(
        expect.any(String),
        file.path,
        "video/quicktime",
        expect.any(AbortSignal),
      );
    },
  );

  it.each([
    Buffer.from("not a video"),
    Buffer.from("GIF89a"),
    Buffer.from("0000001866747970", "hex"),
  ])(
    "rejects unsupported or truncated bytes despite a video MIME and filename",
    async (bytes) => {
      await writeFile(file.path, bytes);
      await expect(
        service.upload("user", "dog", "session", {
          ...file,
          originalname: "clip.mp4",
          size: bytes.length,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.video.create).not.toHaveBeenCalled();
      expect(storage.upload).not.toHaveBeenCalled();
      await expect(readFile(file.path)).rejects.toMatchObject({
        code: "ENOENT",
      });
    },
  );

  it("bounds the global queue while holding the admission lock", async () => {
    prisma.video.count.mockResolvedValue(VIDEO_QUEUE_LIMIT);
    const result = service.upload("user", "dog", "session", file);
    await expect(result).rejects.toBeInstanceOf(HttpException);
    await expect(result).rejects.toMatchObject({ status: 429 });
    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(prisma.video.create).not.toHaveBeenCalled();
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it("rejects a session removed during upload admission", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.upload("user", "dog", "session", file),
    ).rejects.toThrow("Training session not found");
    expect(prisma.video.create).not.toHaveBeenCalled();
    expect(storage.upload).not.toHaveBeenCalled();
    await expect(readFile(file.path)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("keeps historical videos readable and removable after the assignment is removed", async () => {
    prisma.dogExercise.findUnique.mockResolvedValue(null);
    prisma.video.findFirst.mockResolvedValue({
      outputPath: "encoded/video.mp4",
    } as never);
    storage.signedUrl.mockResolvedValue("https://storage.example/signed");

    await expect(service.list("user", "dog", "session")).resolves.toEqual([]);
    await expect(
      service.playback("user", "dog", "session", "video"),
    ).resolves.toMatchObject({
      url: "https://storage.example/signed",
    });
    await expect(
      service.remove("user", "dog", "session", "video"),
    ).resolves.toBeUndefined();
    expect(prisma.video.updateMany).toHaveBeenCalledWith({
      where: {
        id: "video",
        userId: "user",
        dogId: "dog",
        sessionId: "session",
        status: { not: "uploading" },
      },
      data: { status: "deleting" },
    });
  });

  it("rejects a fourth video before storage upload and removes the temporary file", async () => {
    prisma.video.findMany.mockResolvedValue([
      { slot: 1 },
      { slot: 2 },
      { slot: 3 },
    ] as never);
    await expect(
      service.upload("user", "dog", "session", file),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.video.findMany).toHaveBeenCalledWith({
      where: {
        dogId: "dog",
        sessionId: "session",
        status: { not: "deleting" },
      },
      select: { slot: true },
    });
    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.video.findMany.mock.invocationCallOrder[0],
    );
    expect(prisma.video.create).not.toHaveBeenCalled();
    expect(storage.upload).not.toHaveBeenCalled();
    await expect(readFile(file.path)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("allows another session of the same exercise its own three slots", async () => {
    prisma.video.findMany.mockImplementation((async ({
      where,
    }: {
      where: { sessionId: string };
    }) =>
      where.sessionId === "session"
        ? [{ slot: 1 }, { slot: 2 }, { slot: 3 }]
        : []) as never);
    await service.upload("user", "dog", "another-session", file);
    expect(prisma.video.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        sessionId: "another-session",
        exerciseId: "exercise",
        slot: 1,
      }),
    });
  });

  it("cannot play or remove a video through a different session", async () => {
    prisma.video.findFirst.mockResolvedValue(null);
    prisma.video.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.playback("user", "dog", "another-session", "video"),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.remove("user", "dog", "another-session", "video"),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.video.findFirst).toHaveBeenCalledWith({
      where: {
        id: "video",
        userId: "user",
        dogId: "dog",
        sessionId: "another-session",
        status: "completed",
      },
    });
    expect(prisma.video.updateMany).toHaveBeenCalledWith({
      where: {
        id: "video",
        userId: "user",
        dogId: "dog",
        sessionId: "another-session",
        status: { not: "uploading" },
      },
      data: { status: "deleting" },
    });
    expect(storage.signedUrl).not.toHaveBeenCalled();
  });

  it.each([
    [[], 1],
    [[1, 2], 3],
    [[1, 3], 2],
  ])(
    "allocates a free slot with occupied slots %j",
    async (slots, expected) => {
      prisma.video.findMany.mockResolvedValue(
        slots.map((slot) => ({ slot })) as never,
      );
      await service.upload("user", "dog", "session", file);
      expect(prisma.video.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ slot: expected }),
      });
    },
  );

  it("retains a failed job for retryable remote cleanup when storage fails", async () => {
    storage.upload.mockRejectedValue(new Error("storage unavailable"));
    await expect(
      service.upload("user", "dog", "session", file),
    ).rejects.toThrow("storage unavailable");
    expect(prisma.video.updateMany).toHaveBeenCalledWith({
      where: { id: "video", status: "uploading" },
      data: { status: "failed", error: "uploadFailed" },
    });
    await expect(readFile(file.path)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rejects another owner's dog before accessing any video", async () => {
    prisma.dog.findFirst.mockResolvedValue(null);
    await expect(
      service.assertAccess("attacker", "dog", "session"),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.dog.findFirst).toHaveBeenCalledWith({
      where: { id: "dog", userId: "attacker" },
      select: { id: true },
    });
    expect(prisma.scheduledExercise.findFirst).not.toHaveBeenCalled();
    expect(prisma.video.findMany).not.toHaveBeenCalled();
  });

  it("rejects a missing, deleted, lesson, or foreign-dog session", async () => {
    prisma.scheduledExercise.findFirst.mockResolvedValue(null);
    await expect(
      service.assertAccess("user", "dog", "foreign"),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.scheduledExercise.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign", dogId: "dog", kind: "exercise", deletedAt: null },
      select: { id: true, exerciseId: true },
    });
    expect(prisma.video.updateMany).not.toHaveBeenCalled();
  });

  it("only signs a completed video owned by this handler and belonging to this training session", async () => {
    prisma.video.findFirst.mockResolvedValue({
      outputPath: "encoded/video.mp4",
    } as never);
    storage.signedUrl.mockResolvedValue("https://storage.example/signed");
    expect(await service.playback("user", "dog", "session", "video")).toEqual({
      url: "https://storage.example/signed",
      expiresIn: 3600,
    });
    expect(prisma.video.findFirst).toHaveBeenCalledWith({
      where: {
        id: "video",
        userId: "user",
        dogId: "dog",
        sessionId: "session",
        status: "completed",
      },
    });
    prisma.video.findFirst.mockResolvedValue(null);
    await expect(
      service.playback("user", "dog", "session", "other"),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.signedUrl).toHaveBeenCalledTimes(1);
  });

  it("hides deleted jobs and internal object paths in the status list", async () => {
    await service.list("user", "dog", "session");
    const args = prisma.video.findMany.mock.calls[0][0]!;
    expect(args.where).toMatchObject({
      userId: "user",
      dogId: "dog",
      sessionId: "session",
      status: { not: "deleting" },
    });
    expect(args.select).not.toHaveProperty("filePath");
    expect(args.select).not.toHaveProperty("outputPath");
  });
});

// Existing feature scenarios run with Plus; Free boundaries are covered in subscription-access.spec.ts.
vi.mock("@/shared/subscription/subscription-access", async (original) => ({
  ...(await original<object>()),
  subscriptionAccess: async () => ({
    isPlus: true,
    activeDogId: null,
    needsDogChoice: false,
  }),
  assertDogAccess: async () => {},
  assertPlus: async () => {},
  lockSubscription: async () => {},
}));
