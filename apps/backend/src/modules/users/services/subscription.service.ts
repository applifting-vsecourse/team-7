import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import type {
  AnalyticsEventType,
  PaymentMethod,
  Prisma,
} from "@/generated/prisma/client";
import { paymentDates, paymentPeriod } from "@/modules/users/domain/payment";
import { renewalSchedule } from "@/modules/users/domain/renewal-schedule";
import {
  reasonsWithDetail,
  type CancellationReason,
  type SubscriptionAction,
  type SubscriptionStatus,
} from "@/modules/users/domain/subscription";
import { recordAnalyticsEvent } from "@/shared/analytics/analytics-events";
import {
  hasPaidAccess,
  lockSubscription,
  subscriptionAccess,
  subscriptionRequired,
} from "@/shared/subscription/subscription-access";
import {
  dogLimit,
  FREE_DOG_LIMIT,
  FREE_GOAL_LIMIT,
  PLUS_DOG_LIMIT,
} from "@/shared/subscription/subscription.constants";
import { recordPayment } from "./payments";

// Billing actions the product analytics count (#39); the rest only change
// payment details.
const analyticsTypes: Partial<Record<SubscriptionAction, AnalyticsEventType>> =
  {
    trial: "trial_started",
    pay: "subscription_paid",
    cancel: "subscription_cancelled",
    resume: "subscription_resumed",
  };

type CancellationInput = { reason?: CancellationReason; detail?: string };

/**
 * The answer recorded with a cancellation (#196), or null for other actions.
 * Reason and detail are optional; only cancelling takes them, and only
 * missing_feature and other take a detail.
 */
function cancellationRecord(
  action: SubscriptionAction,
  { reason, detail }: CancellationInput,
) {
  const text = detail?.trim() || null;
  if (action !== "cancel") {
    if (reason || text) {
      throw new BadRequestException("Only cancelling takes a reason");
    }
    return null;
  }
  if (text && !(reason && reasonsWithDetail.includes(reason))) {
    throw new BadRequestException("This reason takes no detail");
  }
  return { reason: reason ?? null, detail: text };
}

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  async get(
    userId: string,
    db: Pick<
      Prisma.TransactionClient,
      "subscription" | "dog" | "dogGoal"
    > = this.prisma,
  ) {
    const access = await subscriptionAccess(db, userId);
    const [subscription, dogs, goals] = await Promise.all([
      db.subscription.findUnique({ where: { userId } }),
      db.dog.count({ where: { userId, archivedAt: null } }),
      db.dogGoal.count({
        where: {
          dog: {
            userId,
            archivedAt: null,
            // No active dog chosen yet: nothing counts towards the Free limit.
            ...(!access.isPlus ? { id: access.activeDogId ?? "" } : {}),
          },
          status: "in_progress",
        },
      }),
    ]);
    const now = new Date();
    const paid = hasPaidAccess(subscription, now);
    const trial = !!subscription?.trialEndsAt && subscription.trialEndsAt > now;
    const status: SubscriptionStatus =
      // A failed renewal is pastDue only during paid time or grace; after
      // it ends the account is simply Free again and can pay or trial.
      subscription?.paymentFailed && !subscription.cancelled && paid
        ? "pastDue"
        : paid
          ? subscription?.cancelled
            ? "cancelled"
            : "active"
          : trial
            ? "trial"
            : "free";
    return {
      status,
      ...access,
      billingPeriod: subscription?.billingPeriod ?? "yearly",
      trialEndsAt: subscription?.trialEndsAt ?? null,
      paidUntil: subscription?.paidUntil ?? null,
      graceEndsAt: subscription?.graceEndsAt ?? null,
      retryAt: subscription?.retryAt ?? null,
      trialUsed: !!subscription?.trialEndsAt,
      cardLast4: subscription?.cardLast4 ?? "4242",
      dogs,
      freeDogLimit: FREE_DOG_LIMIT,
      dogLimit: dogLimit(access.isPlus),
      plusDogLimit: PLUS_DOG_LIMIT,
      goals,
      goalLimit: access.isPlus ? null : FREE_GOAL_LIMIT,
    };
  }

  async payments(userId: string) {
    const rows = await this.prisma.subscriptionPayment.findMany({
      where: { userId },
      orderBy: [{ attemptedAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        attemptedAt: true,
        paidAt: true,
        periodStart: true,
        periodEnd: true,
        amountCzk: true,
        billingPeriod: true,
      },
    });
    return rows.map(
      ({ attemptedAt, paidAt, periodStart, periodEnd, ...payment }) => ({
        ...payment,
        ...paymentDates(paidAt ?? attemptedAt, periodStart, periodEnd),
        paid: !!paidAt,
      }),
    );
  }

  async update(
    userId: string,
    action: SubscriptionAction,
    billingPeriod?: "yearly" | "monthly",
    {
      language = "cs",
      method,
      ...cancellation
    }: CancellationInput & {
      language?: "cs" | "en";
      method?: PaymentMethod;
    } = {},
  ) {
    if (method && action !== "pay")
      throw new BadRequestException("Only checkout takes a payment method");
    const cancellationData = cancellationRecord(action, cancellation);
    await this.prisma.$transaction(async (tx) => {
      await lockSubscription(tx, userId);
      const current = await this.get(userId, tx);
      const now = new Date();
      const settleOnCardChange =
        action === "changeCard" &&
        current.paidUntil !== null &&
        current.paidUntil <= now;
      const cardLast4 =
        action === "changeCard"
          ? current.cardLast4 === "4242"
            ? "5556"
            : "4242"
          : action === "pay" && method === "card"
            ? "4242"
            : current.cardLast4;
      // Settle the original renewal even when paying several days into grace.
      // An early mock failure must never shorten already paid time.
      const start =
        action === "failPayment" ||
        current.status === "pastDue" ||
        settleOnCardChange
          ? current.paidUntil
          : current.status === "trial"
            ? current.trialEndsAt
            : null;
      const period = ["pay", "trial"].includes(action)
        ? (billingPeriod ?? current.billingPeriod)
        : current.billingPeriod;
      const payment = paymentPeriod(start ?? now, period);
      const paidUntil = payment.periodEnd;
      const trialEndsAt = new Date(now);
      trialEndsAt.setUTCDate(trialEndsAt.getUTCDate() + 14);
      if (
        action === "trial" &&
        (current.trialUsed || current.status !== "free")
      ) {
        throw new BadRequestException("Trial already used");
      }
      // A failed payment only simulates a failed renewal of a paid period; a
      // failed first payment charges nothing and changes nothing (Figma M11).
      if (
        (action === "cancel" ||
          action === "changeCard" ||
          action === "failPayment") &&
        !["active", "pastDue"].includes(current.status)
      ) {
        throw new BadRequestException("No active subscription");
      }
      if (action === "resume" && current.status !== "cancelled") {
        throw new BadRequestException("Subscription is not cancelled");
      }
      if (
        action === "pay" &&
        ["active", "cancelled"].includes(current.status)
      ) {
        throw new BadRequestException("Subscription is already paid");
      }
      const resolved = {
        paymentFailed: false,
        retryAt: null,
        graceEndsAt: null,
      };
      const { retryAt, graceEndsAt } = renewalSchedule(payment.periodStart);
      const data =
        action === "trial"
          ? {
              trialEndsAt,
              renewalLanguage: null,
              ...resolved,
            }
          : action === "pay"
            ? {
                paidUntil,
                cardLast4,
                renewalLanguage: language,
                cancelled: false,
                ...resolved,
              }
            : action === "failPayment"
              ? { paymentFailed: true, cancelled: false, retryAt, graceEndsAt }
              : action === "cancel"
                ? {
                    cancelled: true,
                    ...resolved,
                  }
                : action === "resume"
                  ? { cancelled: false, renewalLanguage: language }
                  : {
                      cardLast4,
                      ...(settleOnCardChange
                        ? { paidUntil, renewalLanguage: language }
                        : {}),
                      ...resolved,
                    };
      await tx.subscription.upsert({
        where: { userId },
        create: { userId, ...data, billingPeriod: period },
        update: {
          ...data,
          billingPeriod: period,
          ...(["trial", "pay", "resume", "changeCard"].includes(action)
            ? { activeDogId: null }
            : {}),
        },
      });
      if (cancellationData) {
        await tx.subscriptionCancellation.create({
          data: {
            reason: cancellationData.reason,
            // The reason stays anonymous; only the text belongs to the account.
            ...(cancellationData.detail
              ? {
                  detail: { create: { userId, text: cancellationData.detail } },
                }
              : {}),
          },
        });
      }
      const paid = action === "pay" || settleOnCardChange;
      if (paid || action === "failPayment") {
        await recordPayment(
          tx,
          userId,
          payment,
          cardLast4,
          language,
          now,
          paid,
          method ?? "card",
        );
      }
      const analyticsType = analyticsTypes[settleOnCardChange ? "pay" : action];
      if (analyticsType) await recordAnalyticsEvent(tx, userId, analyticsType);
    });
    return this.current(userId);
  }
  async dogChoices(userId: string) {
    const access = await subscriptionAccess(this.prisma, userId);
    if (!access.needsDogChoice) return [];
    const dogs = await this.prisma.dog.findMany({
      where: { userId, archivedAt: null },
      select: {
        id: true,
        name: true,
        breed: true,
        avatarVersion: true,
        _count: {
          select: { goals: { where: { status: { not: "completed" } } } },
        },
      },
    });
    return dogs.map(({ _count, ...dog }) => ({
      ...dog,
      unfinishedGoals: _count.goals,
    }));
  }

  async chooseDog(userId: string, dogId: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockSubscription(tx, userId);
      const access = await subscriptionAccess(tx, userId);
      if (
        access.isPlus ||
        (!access.needsDogChoice && access.activeDogId !== dogId)
      )
        throw subscriptionRequired("dogChoiceRequired");
      const dog = await tx.dog.findFirst({
        where: { id: dogId, userId, archivedAt: null },
        select: { id: true },
      });
      if (!dog) throw new NotFoundException("Dog not found");
      await tx.subscription.upsert({
        where: { userId },
        create: { userId, activeDogId: dogId },
        update: { activeDogId: dogId },
      });
      return this.pauseExcessGoals(tx, userId);
    });
  }

  /**
   * The subscription as the app sees it. Free allows FREE_GOAL_LIMIT goals in
   * progress; an account over it (a lapsed Plus, a newly chosen active dog)
   * gets every goal in progress paused here on the server, whichever client
   * reads it. `pausedGoals` says how many just were.
   */
  async current(userId: string) {
    const data = await this.get(userId);
    if (
      !data.activeDogId ||
      data.goalLimit === null ||
      data.goals <= data.goalLimit
    )
      return { ...data, pausedGoals: 0 };
    return this.prisma.$transaction(async (tx) => {
      await lockSubscription(tx, userId);
      return this.pauseExcessGoals(tx, userId);
    });
  }

  // The caller holds the account lock for the entire check and update.
  private async pauseExcessGoals(tx: Prisma.TransactionClient, userId: string) {
    const data = await this.get(userId, tx);
    if (
      !data.activeDogId ||
      data.goalLimit === null ||
      data.goals <= data.goalLimit
    ) {
      return { ...data, pausedGoals: 0 };
    }
    const { count } = await tx.dogGoal.updateMany({
      where: { dogId: data.activeDogId, status: "in_progress" },
      data: { status: "paused" },
    });
    return { ...(await this.get(userId, tx)), pausedGoals: count };
  }
}
