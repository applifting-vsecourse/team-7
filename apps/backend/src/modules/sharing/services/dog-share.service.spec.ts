import { ConflictException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "@/core/prisma/prisma.service";
import { DogShareService } from "./dog-share.service";

type Share = { dogId: string; token: string; createdAt: Date };

describe("dog share (owner)", () => {
  const dogs = [
    { id: "dog-a", userId: "user-a", archivedAt: null as Date | null },
    { id: "dog-b", userId: "user-b", archivedAt: null as Date | null },
  ];
  let shares: Share[];
  const create = vi.fn(({ data }: { data: Omit<Share, "createdAt"> }) => {
    if (shares.some((share) => share.dogId === data.dogId))
      return Promise.reject({ code: "P2002" });
    const share = { ...data, createdAt: new Date() };
    shares.push(share);
    return Promise.resolve({ token: share.token, createdAt: share.createdAt });
  });
  const prisma = {
    dog: {
      findFirst: ({ where }: { where: { id: string; userId: string } }) =>
        Promise.resolve(
          dogs.find(
            (dog) => dog.id === where.id && dog.userId === where.userId,
          ) ?? null,
        ),
    },
    dogShare: {
      findUnique: ({ where }: { where: { dogId: string } }) => {
        const share = shares.find((item) => item.dogId === where.dogId);
        return Promise.resolve(
          share ? { token: share.token, createdAt: share.createdAt } : null,
        );
      },
      create,
      deleteMany: vi.fn(({ where }: { where: { dogId: string } }) => {
        shares = shares.filter((share) => share.dogId !== where.dogId);
        return Promise.resolve({ count: 1 });
      }),
    },
  };
  const service = new DogShareService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
    shares = [];
    dogs[0].archivedAt = null;
  });

  it("creates a random URL-safe token and returns it from GET", async () => {
    const share = await service.create("user-a", "dog-a");
    expect(share.token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    await expect(service.get("user-a", "dog-a")).resolves.toEqual({ share });
  });

  it("returns null from GET when the dog isn't shared", async () => {
    await expect(service.get("user-a", "dog-a")).resolves.toEqual({
      share: null,
    });
  });

  it("is idempotent: sharing again returns the same link", async () => {
    const first = await service.create("user-a", "dog-a");
    const second = await service.create("user-a", "dog-a");
    expect(second).toEqual(first);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("returns the concurrently created link on a unique conflict", async () => {
    shares.push({ dogId: "dog-a", token: "raced", createdAt: new Date() });
    vi.spyOn(prisma.dogShare, "findUnique").mockResolvedValueOnce(null);
    await expect(service.create("user-a", "dog-a")).resolves.toMatchObject({
      token: "raced",
    });
  });

  it("refuses a new link for an archived dog but still revokes its link", async () => {
    shares.push({ dogId: "dog-a", token: "old", createdAt: new Date() });
    dogs[0].archivedAt = new Date();
    await expect(service.create("user-a", "dog-a")).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(service.get("user-a", "dog-a")).resolves.toMatchObject({
      share: { token: "old" },
    });
    await service.remove("user-a", "dog-a");
    expect(shares).toEqual([]);
  });

  it("revokes the link and issues a new token when shared again", async () => {
    const first = await service.create("user-a", "dog-a");
    await service.remove("user-a", "dog-a");
    await expect(service.get("user-a", "dog-a")).resolves.toEqual({
      share: null,
    });
    const second = await service.create("user-a", "dog-a");
    expect(second.token).not.toBe(first.token);
  });

  it("revoking a dog that isn't shared succeeds", async () => {
    await expect(service.remove("user-a", "dog-a")).resolves.toBeUndefined();
  });

  it("treats another handler's dog as not found", async () => {
    shares.push({ dogId: "dog-b", token: "theirs", createdAt: new Date() });
    for (const action of [
      () => service.get("user-a", "dog-b"),
      () => service.create("user-a", "dog-b"),
      () => service.remove("user-a", "dog-b"),
    ])
      await expect(action()).rejects.toBeInstanceOf(NotFoundException);
    expect(shares).toHaveLength(1);
    expect(create).not.toHaveBeenCalled();
  });
});

// Plan limits are covered in subscription-access.spec.ts.
vi.mock("@/shared/subscription/subscription-access", async (original) => ({
  ...(await original<object>()),
  assertDogAccess: async () => {},
}));
