import { PrismaService } from "@/core/prisma/prisma.service";
import { newShareToken } from "@/modules/sharing/services/dog-share.service";

const SEED_SHARE_OWNER = "caffeinatedduck@example.com";

/** A random token like a real share, so a seeded database has no guessable link. */
export async function seedShares(prisma: PrismaService): Promise<void> {
  const dog = await prisma.dog.findFirst({
    where: { user: { email: SEED_SHARE_OWNER }, archivedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!dog) return;
  // A revoked demo link is recreated; an existing one is kept.
  const { token } = await prisma.dogShare.upsert({
    where: { dogId: dog.id },
    update: {},
    create: { dogId: dog.id, token: newShareToken() },
    select: { token: true },
  });
  console.log(`Demo share link: /s/${token}`);
}
