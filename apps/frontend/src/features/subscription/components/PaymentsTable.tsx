import { Button, Chip, Table } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Payment } from "@/entities/subscription/api/paymentsQueryOptions";

export function PaymentsTable({
  payments,
  compact,
  onPay,
}: {
  payments: Payment[];
  compact: boolean;
  onPay?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const format = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return (
    <Table.Body>
      {payments.map(
        (
          { id, date, billingPeriod, amountCzk, from, through, paid },
          index,
        ) => {
          const paidOn = format.format(new Date(date));
          const plan = t(($) => $.payments[billingPeriod]);
          const period = format.formatRange(new Date(from), new Date(through));
          const amount = t(($) => $.payments.price, { amount: amountCzk });
          const status = (
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
              <Chip
                size="sm"
                color={paid ? "success" : "danger"}
                variant="soft"
              >
                <Chip.Label>
                  {paid
                    ? t(($) => $.payments.paid)
                    : t(($) => $.payments.unpaid)}
                </Chip.Label>
              </Chip>
              {!paid && index === 0 && onPay && (
                <Button
                  size={compact ? "sm" : "md"}
                  className="w-full lg:ml-auto lg:w-auto"
                  onPress={onPay}
                >
                  {t(($) => $.payments.pay)}
                </Button>
              )}
            </div>
          );
          return compact ? (
            <Table.Row id={id} key={id}>
              <Table.Cell>
                <div className="flex flex-col gap-2 py-2 text-base">
                  <div className="flex flex-wrap justify-between gap-2 font-semibold">
                    <span>{paidOn}</span>
                    <span>{amount}</span>
                  </div>
                  <span>
                    {plan} · {period}
                  </span>
                  {status}
                </div>
              </Table.Cell>
            </Table.Row>
          ) : (
            <Table.Row id={id} key={id}>
              <Table.Cell>{paidOn}</Table.Cell>
              <Table.Cell>{plan}</Table.Cell>
              <Table.Cell>{period}</Table.Cell>
              <Table.Cell>{amount}</Table.Cell>
              <Table.Cell>{status}</Table.Cell>
            </Table.Row>
          );
        },
      )}
    </Table.Body>
  );
}
