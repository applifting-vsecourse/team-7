import { useState } from "react";
import { Alert, Button, Skeleton, Table, useMediaQuery } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { SettingsSectionHeader } from "@/components/SettingsSectionHeader";
import { paymentsQueryOptions } from "@/entities/subscription/api/paymentsQueryOptions";

import { PaymentsTable } from "./PaymentsTable";

const batch = 12;

export function PaymentHistory({
  userId,
  onPay,
}: {
  userId: string;
  onPay?: () => void;
}) {
  const { t } = useTranslation();
  const compact = useMediaQuery("(max-width: 1023px)");
  const [limit, setLimit] = useState(batch);
  const query = useQuery(paymentsQueryOptions(userId));
  const rows = query.data ?? [];
  const empty = query.isSuccess && !rows.length;
  const columns = compact
    ? [t(($) => $.payments.payment)]
    : [
        t(($) => $.payments.date),
        t(($) => $.payments.plan),
        t(($) => $.payments.period),
        t(($) => $.payments.amount),
        t(($) => $.payments.status),
      ];
  return (
    <section aria-labelledby="payments" className="flex min-w-0 flex-col gap-6">
      <SettingsSectionHeader
        id="payments"
        title={t(($) => $.payments.title)}
        description={
          empty ? t(($) => $.payments.empty) : t(($) => $.payments.description)
        }
      />
      {!empty && (
        <Table>
          <Table.ScrollContainer>
            <Table.Content
              key={columns.length}
              aria-labelledby="payments"
              aria-busy={query.isPending}
            >
              <Table.Header>
                {columns.map((label, index) => (
                  <Table.Column key={label} isRowHeader={index === 0}>
                    {label}
                  </Table.Column>
                ))}
              </Table.Header>
              {query.isError ? (
                <Table.Body
                  renderEmptyState={() => (
                    <div className="flex animate-enter flex-col items-center gap-4 py-8">
                      <Alert status="danger">
                        <Alert.Indicator />
                        <Alert.Content>
                          <Alert.Title>
                            {t(($) => $.payments.error)}
                          </Alert.Title>
                        </Alert.Content>
                      </Alert>
                      <Button
                        variant="secondary"
                        isPending={query.isFetching}
                        onPress={() => void query.refetch()}
                      >
                        {t(($) => $.dogs.retry)}
                      </Button>
                    </div>
                  )}
                >
                  {[]}
                </Table.Body>
              ) : query.isPending ? (
                <Table.Body>
                  {[1, 2, 3].map((id) => (
                    <Table.Row key={id} id={id}>
                      {columns.map((label) => (
                        <Table.Cell key={label}>
                          <Skeleton className="h-3 w-2/3 rounded-lg" />
                          {compact && (
                            <Skeleton className="mt-2 h-3 w-1/3 rounded-lg" />
                          )}
                        </Table.Cell>
                      ))}
                    </Table.Row>
                  ))}
                </Table.Body>
              ) : (
                <PaymentsTable
                  payments={rows.slice(0, limit)}
                  compact={compact}
                  onPay={onPay}
                />
              )}
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}
      {query.isSuccess && rows.length > limit && (
        <Button
          className="self-center"
          variant="secondary"
          onPress={() => setLimit((n) => n + batch)}
        >
          {t(($) => $.payments.older)}
        </Button>
      )}
    </section>
  );
}
