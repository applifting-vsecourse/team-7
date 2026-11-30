import { createFileRoute, notFound } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import Layout from "@/components/Layout";

import { GamificationPlayground } from "@/features/playground/components/GamificationPlayground";

// Dev-only: production builds answer 404, so the mock page never ships to users.
export const Route = createFileRoute("/dev/gamification")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: GamificationPage,
});

function GamificationPage() {
  const { t } = useTranslation();
  return (
    <Layout title={t(($) => $.playground.title)} showMenu={false}>
      <GamificationPlayground />
    </Layout>
  );
}
