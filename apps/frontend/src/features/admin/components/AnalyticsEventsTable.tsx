import { Table } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type {
  AnalyticsEventsData,
  AnalyticsEventType,
} from "@/features/admin/api/adminAnalyticsQueryOptions";

export function AnalyticsEventsTable({
  events,
  typeLabel,
}: {
  events: AnalyticsEventsData["events"];
  typeLabel: (type: AnalyticsEventType) => string;
}) {
  const { t, i18n } = useTranslation();
  const dateTime = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={t(($) => $.analytics.events)}>
          <Table.Header>
            <Table.Column isRowHeader>
              {t(($) => $.analytics.eventType)}
            </Table.Column>
            <Table.Column>{t(($) => $.analytics.eventTime)}</Table.Column>
          </Table.Header>
          <Table.Body>
            {events.map((event, index) => {
              const id = `${event.occurredAt}-${event.type}-${index}`;
              return (
                <Table.Row key={id} id={id}>
                  <Table.Cell>{typeLabel(event.type)}</Table.Cell>
                  <Table.Cell>
                    {dateTime.format(new Date(event.occurredAt))}
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
