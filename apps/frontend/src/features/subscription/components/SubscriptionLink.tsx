import { Button, buttonVariants } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { SettingsSectionHeader } from "@/components/SettingsSectionHeader";
import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";

import { planLabel } from "@/features/subscription/lib/subscriptionSettings";

export function SubscriptionLink({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { data, isLoadingError, refetch } = useQuery(
    subscriptionQueryOptions(userId),
  );
  return (
    <section
      aria-labelledby="subscription-heading"
      className="flex flex-col items-start gap-6"
    >
      <SettingsSectionHeader
        id="subscription-heading"
        title={t(($) => $.subscription.title)}
        description={t(($) => $.subscription.manageDescription)}
      />
      {isLoadingError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-danger">
            {t(($) => $.subscription.loadError)}
          </p>
          <Button size="sm" variant="secondary" onPress={() => void refetch()}>
            {t(($) => $.dogs.retry)}
          </Button>
        </div>
      ) : (
        data && (
          <dl className="flex w-full justify-between gap-4">
            <dt className="text-muted">{t(($) => $.subscription.plan)}</dt>
            <dd className="text-right font-medium">{planLabel(data, t)}</dd>
          </dl>
        )
      )}
      <Link
        to={ROUTES.subscription}
        className={buttonVariants({
          variant: "secondary",
          size: "sm",
          className: "w-full sm:w-auto",
        })}
      >
        {t(($) => $.subscription.manage)}
      </Link>
    </section>
  );
}
