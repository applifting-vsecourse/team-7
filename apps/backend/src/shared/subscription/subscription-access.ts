import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { Prisma, Subscription } from "@/generated/prisma/client";

type AccessDb = Pick<Prisma.TransactionClient, "subscription" | "dog">;

type Coverage = Pick<Subscription, "paidUntil" | "trialEndsAt"> &
  Partial<
    Pick<
      Subscription,
      "cancelled" | "paymentFailed" | "renewalLanguage" | "graceEndsAt"
    >
  >;

export function hasPaidAccess(s: Coverage | null, now: Date) {
  if (!s?.paidUntil) return false;
  if (s.paidUntil > now) return true;
  if (s.paymentFailed && !s.cancelled && s.graceEndsAt && s.graceEndsAt > now)
    return true;
  // The renewal worker runs once per minute. Allow it one tick and a retry
  // before a read can lock dogs or pause a renewing subscriber's goals.
  return Boolean(
    s.renewalLanguage &&
    !s.cancelled &&
    !s.paymentFailed &&
    now.getTime() - s.paidUntil.getTime() < 2 * 60_000,
  );
}

export const hasPlus = (s: Coverage | null, now = new Date()) =>
  hasPaidAccess(s, now) || Boolean(s?.trialEndsAt && s.trialEndsAt > now);

export function subscriptionRequired(
  code:
    | "dogLocked"
    | "dogLimit"
    | "goalLimit"
    | "plusRequired"
    | "dogChoiceRequired"
    | "dogArchived"
    | "activeDogArchive",
) {
  return new ForbiddenException({
    code,
    message: "This action requires Plus or an active dog selection",
  });
}

export async function subscriptionAccess(db: AccessDb, userId: string) {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (hasPlus(subscription))
    return { isPlus: true, activeDogId: null, needsDogChoice: false };
  const dogs = await db.dog.findMany({
    where: { userId, archivedAt: null },
    select: { id: true },
  });
  const activeDogId =
    dogs.find((dog) => dog.id === subscription?.activeDogId)?.id ??
    (dogs.length === 1 ? dogs[0].id : null);
  return {
    isPlus: false,
    activeDogId,
    needsDogChoice: dogs.length > 1 && !activeDogId,
  };
}

export async function assertDogAccess(
  db: AccessDb,
  userId: string,
  dogId: string,
) {
  const access = await subscriptionAccess(db, userId);
  if (access.isPlus || access.activeDogId === dogId) return;
  // A missing or foreign dog is "not found", never an upsell.
  const dog = await db.dog.findFirst({
    where: { id: dogId, userId },
    select: { archivedAt: true },
  });
  if (!dog) throw new NotFoundException("Dog not found");
  // Free can restore an archived dog but not browse it (Figma M14).
  if (dog.archivedAt) throw subscriptionRequired("dogArchived");
  throw subscriptionRequired(
    access.needsDogChoice ? "dogChoiceRequired" : "dogLocked",
  );
}

export async function assertPlus(db: AccessDb, userId: string) {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  if (!hasPlus(subscription)) throw subscriptionRequired("plusRequired");
}

// Serialize quota changes across every dog and discipline for this account.
// Acquire this before any reads in a write transaction.
export async function lockSubscription(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE`;
}
