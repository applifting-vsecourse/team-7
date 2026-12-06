import { Injectable, NotFoundException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { PrismaService } from "@/core/prisma/prisma.service";
import { findActiveDog } from "@/modules/dogs/domain/owned-dog";
import type {
  DogShare,
  DogShareState,
} from "@/modules/sharing/domain/shared-dog";

const shareSelect = { token: true, createdAt: true } as const;

const isUniqueViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2002";

export const newShareToken = () => randomBytes(16).toString("base64url");

/** The owner's side of a dog's public link: one link per dog at a time. */
@Injectable()
export class DogShareService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string, dogId: string): Promise<DogShareState> {
    await this.assertOwner(userId, dogId);
    const share = await this.prisma.dogShare.findUnique({
      where: { dogId },
      select: shareSelect,
    });
    return { share };
  }

  /** Returns the existing link, or creates one; archived dogs get none (409). */
  async create(userId: string, dogId: string): Promise<DogShare> {
    await findActiveDog(this.prisma, userId, dogId);
    const existing = await this.prisma.dogShare.findUnique({
      where: { dogId },
      select: shareSelect,
    });
    if (existing) return existing;
    try {
      return await this.prisma.dogShare.create({
        data: { dogId, token: newShareToken() },
        select: shareSelect,
      });
    } catch (error) {
      // A concurrent request created the link first: return that one.
      if (!isUniqueViolation(error)) throw error;
      const created = await this.prisma.dogShare.findUnique({
        where: { dogId },
        select: shareSelect,
      });
      if (!created) throw error;
      return created;
    }
  }

  /** Deleting the row kills the link at once; a later share gets a new token. */
  async remove(userId: string, dogId: string): Promise<void> {
    await this.assertOwner(userId, dogId);
    await this.prisma.dogShare.deleteMany({ where: { dogId } });
  }

  /**
   * Ownership only, without the plan check of findOwnedDog: a Free handler
   * must always be able to see and revoke a link of a locked or archived dog.
   */
  private async assertOwner(userId: string, dogId: string) {
    const dog = await this.prisma.dog.findFirst({
      where: { id: dogId, userId },
      select: { id: true },
    });
    if (!dog) throw new NotFoundException("Dog not found");
  }
}
