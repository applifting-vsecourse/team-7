import { Rectangles4 } from "@gravity-ui/icons";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import Layout from "@/components/Layout";
import { Sidebar } from "@/components/Sidebar";

import { requireVerifiedSession } from "@/features/auth/lib/require-session";
import { DogFilter } from "@/features/dogs/components/DogFilter";
import { GettingStartedCard } from "@/features/onboarding/components/GettingStartedCard";
import { OverviewContent } from "@/features/overview/components/OverviewContent";

export const Route = createFileRoute("/overview")({
  beforeLoad: requireVerifiedSession,
  component: OverviewPage,
});

function OverviewPage() {
  const { t } = useTranslation();

  return (
    <Layout title={t(($) => $.navigation.overview)} sidebar={<Sidebar />}>
      <section
        aria-labelledby="overview-heading"
        className="flex min-w-0 flex-1 flex-col gap-8 rounded-3xl bg-surface px-5 pt-4 pb-5 md:px-6 md:pt-5 md:pb-6"
      >
        {/* The dog filter sits beside the heading, centred on it. A phone truncates its button; with many
            dogs on a desktop it wraps below. */}
        <div className="flex items-center justify-between gap-x-6 gap-y-3 md:flex-wrap">
          <div className="flex shrink-0 items-center gap-3">
            <Rectangles4
              className="size-8 shrink-0 text-accent"
              aria-hidden="true"
            />
            <h1
              id="overview-heading"
              className="text-3xl leading-9 font-semibold"
            >
              {t(($) => $.navigation.overview)}
            </h1>
          </div>
          <DogFilter />
        </div>
        <GettingStartedCard />
        <OverviewContent />
      </section>
    </Layout>
  );
}
