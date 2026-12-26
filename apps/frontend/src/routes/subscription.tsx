import { CrownDiamond } from "@gravity-ui/icons";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import Layout from "@/components/Layout";
import { Sidebar } from "@/components/Sidebar";

import { requireVerifiedSession } from "@/features/auth/lib/require-session";
import { SubscriptionSettings } from "@/features/subscription/components/SubscriptionSettings";

export const Route = createFileRoute("/subscription")({
  beforeLoad: requireVerifiedSession,
  component: SubscriptionPage,
});

function SubscriptionPage() {
  const { t } = useTranslation();
  const { userId } = Route.useRouteContext();
  return (
    <Layout title={t(($) => $.subscription.title)} sidebar={<Sidebar />}>
      <section
        aria-labelledby="subscription-title"
        className="flex min-w-0 flex-1 flex-col gap-12 rounded-3xl bg-surface px-5 pt-4 pb-5 md:px-6 md:pt-5 md:pb-6"
      >
        <h1
          id="subscription-title"
          className="flex items-center gap-3 text-3xl leading-9 font-semibold tracking-tight"
        >
          <CrownDiamond
            className="size-7 shrink-0 text-accent"
            aria-hidden="true"
          />
          {t(($) => $.subscription.title)}
        </h1>
        <SubscriptionSettings key={userId} userId={userId} />
      </section>
    </Layout>
  );
}
