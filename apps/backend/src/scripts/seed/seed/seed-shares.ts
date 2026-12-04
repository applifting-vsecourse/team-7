import { PrismaService } from "@/core/prisma/prisma.service";

/** Fixed so the demo link is known: /shared/seed-share-caffeinated-duck */
export const SEED_SHARE_TOKEN = "seed-share-caffeinated-duck";
const SEED_SHARE_OWNER = "caffeinatedduck@example.com";

export async function seedShares(prisma: PrismaService): Promise<void> {
  const dog = await prisma.dog.findFirst({
    where: { user: { email: SEED_SHARE_OWNER }, archivedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!dog) return;
  // A revoked demo link is recreated; an existing one (any token) is kept.
  await prisma.dogShare.upsert({
    where: { dogId: dog.id },
    update: {},
    create: { dogId: dog.id, token: SEED_SHARE_TOKEN },
  });
}
