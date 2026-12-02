import type {
  WeeklyRecapData,
  WeeklyStatsData,
} from "../api/overviewQueryOptions";
import { Tabs, useMediaQuery } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { MonthlyRecap } from "./MonthlyRecap";
import { WeeklyRecap } from "./WeeklyRecap";
import { WeeklyStats } from "./WeeklyStats";

/**
 * US-017: this week, last week's recap (when it had a training) and the
 * month card. On wide screens (xl) this week sits beside the recap with the
 * month under it; narrower, the two weeks share one card with a tab each and
 * the month follows below, so no column gets squeezed.
 */
export function OverviewSummary({
  stats,
  recap,
}: {
  stats: WeeklyStatsData;
  recap: WeeklyRecapData | null;
}) {
  const { t } = useTranslation();
  const wide = useMediaQuery("(min-width: 1280px)");

  if (wide) {
    return (
      <div className="grid w-full grid-cols-2 items-stretch gap-6">
        <WeeklyStats data={stats} />
        <div className="flex min-w-0 flex-col gap-6">
          {recap && <WeeklyRecap recap={recap} weekStart={stats.weekStart} />}
          <MonthlyRecap />
        </div>
      </div>
    );
  }
  // An empty plan is what the recap asks the handler to fix: open it first.
  const planned = recap?.nextWeek.planned.some(Boolean) ?? true;
  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      {recap ? (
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
            <WeeklyRecap
              recap={recap}
              weekStart={stats.weekStart}
              hideHeading
            />
          </Tabs.Panel>
        </Tabs>
      ) : (
        <WeeklyStats data={stats} />
      )}
      <MonthlyRecap />
    </div>
  );
}
