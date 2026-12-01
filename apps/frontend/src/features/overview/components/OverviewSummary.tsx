import type {
  WeeklyRecapData,
  WeeklyStatsData,
} from "../api/overviewQueryOptions";
import { Tabs, useMediaQuery } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { WeeklyRecap } from "./WeeklyRecap";
import { WeeklyStats } from "./WeeklyStats";

/**
 * US-017: this week and, Sunday to Tuesday, last week's recap. Side by side
 * from md up; on a phone one card with a tab each, so the day's trainings
 * stay near the top. Without a recap it is just this week.
 */
export function OverviewSummary({
  stats,
  recap,
}: {
  stats: WeeklyStatsData;
  recap: WeeklyRecapData | null;
}) {
  const { t } = useTranslation();
  const isMobile = useMediaQuery("(max-width: 767px)");

  if (!recap || !isMobile) {
    // Without a recap this week keeps its half, as it did beside the lists.
    return (
      <div className="grid w-full items-stretch gap-6 md:grid-cols-2">
        <WeeklyStats data={stats} />
        {recap && <WeeklyRecap recap={recap} weekStart={stats.weekStart} />}
      </div>
    );
  }
  // An empty plan is what the recap asks the handler to fix: open it first.
  const planned = recap.nextWeek.planned.some(Boolean);
  return (
    <Tabs
      className="w-full"
      defaultSelectedKey={planned ? "this-week" : "last-week"}
    >
      <Tabs.ListContainer>
        <Tabs.List aria-label={t(($) => $.overview.summary)}>
          <Tabs.Tab id="this-week">
            {t(($) => $.overview.thisWeek)}
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="last-week">
            {t(($) => $.overview.lastWeek)}
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="this-week" className="pt-4">
        <WeeklyStats data={stats} hideHeading />
      </Tabs.Panel>
      <Tabs.Panel id="last-week" className="pt-4">
        <WeeklyRecap recap={recap} weekStart={stats.weekStart} hideHeading />
      </Tabs.Panel>
    </Tabs>
  );
}
