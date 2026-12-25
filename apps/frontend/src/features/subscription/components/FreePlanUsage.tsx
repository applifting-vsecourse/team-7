import { Label, ProgressBar } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";
import { FREE_GOAL_LIMIT } from "@/entities/subscription/plans";

export function FreePlanUsage({
  subscription,
}: {
  subscription: Subscription;
}) {
  const { t } = useTranslation();
  const limits = [
    {
      label: t(($) => $.subscription.dogs),
      count: subscription.dogs,
      limit: subscription.freeDogLimit,
    },
    {
      label: t(($) => $.subscription.goals),
      count: subscription.goals,
      limit: subscription.goalLimit ?? FREE_GOAL_LIMIT,
    },
  ];
  return (
    <div className="flex w-full flex-col gap-4">
      {limits.map(({ label, count, limit }) => (
        <ProgressBar
          key={label}
          value={count}
          maxValue={limit}
          valueLabel={t(($) => $.subscription.usage, { count, limit })}
          color={count >= limit ? "warning" : "accent"}
        >
          <Label>{label}</Label>
          <ProgressBar.Output />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      ))}
    </div>
  );
}
