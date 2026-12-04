import { Table } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";
import { formatWeekRange } from "@/features/admin/lib/weekRange";

export function AnalyticsWeeksTable({
  weeks,
  rate,
}: {
  weeks: AnalyticsData["weeks"];
  /** Formats a ratio, or says it cannot be computed. */
  rate: (value: number | null) => string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "cs";
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={t(($) => $.analytics.weeks)}>
          <Table.Header>
            <Table.Column isRowHeader>
              {t(($) => $.analytics.week)}
            </Table.Column>
            <Table.Column>{t(($) => $.analytics.activeUsers)}</Table.Column>
            <Table.Column>
              {t(($) => $.analytics.retainedNextWeek)}
            </Table.Column>
            <Table.Column>{t(($) => $.analytics.retention)}</Table.Column>
          </Table.Header>
          <Table.Body>
            {weeks.map((week) => (
              <Table.Row key={week.weekStart} id={week.weekStart}>
                <Table.Cell>
                  {formatWeekRange(week.weekStart, locale, true)}
                </Table.Cell>
                <Table.Cell>{week.activeUsers}</Table.Cell>
                <Table.Cell>
                  {week.retainedNextWeek ?? t(($) => $.analytics.weekNotOver)}
                </Table.Cell>
                <Table.Cell>{rate(week.retention)}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
