import { useTranslation } from "react-i18next";

import type { PaymentOrder } from "@/features/subscription/lib/payment";
import { subscriptionDate } from "@/features/subscription/lib/subscriptionSettings";

export function PaymentSummary({ order }: { order: PaymentOrder }) {
  const { t, i18n } = useTranslation();
  const date = (value: Date) =>
    subscriptionDate(value.toISOString(), i18n.language);
  const money = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const amount = (value: number) =>
    t(($) => $.gateway.amount, { price: money.format(value) });
  const yearly = order.period === "yearly";
  return (
    <section className="flex flex-col gap-4 text-sm leading-6">
      <div>
        <p className="text-muted">{t(($) => $.gateway.merchant)}</p>
        <h2 className="text-xl font-semibold tracking-tight">
          {t(($) => $.gateway.brand)}
        </h2>
      </div>
      <div>
        <p className="text-base font-medium">
          {yearly ? t(($) => $.gateway.yearly) : t(($) => $.gateway.monthly)}
        </p>
        <p className="mt-1 text-muted">
          {date(order.start)} – {date(order.end)}
        </p>
      </div>
      <dl className="mt-1 flex flex-col gap-4 border-t border-border pt-5 lg:text-base">
        <div className="hidden justify-between lg:flex">
          <dt className="text-muted">{t(($) => $.gateway.net)}</dt>
          <dd>{amount(order.net)}</dd>
        </div>
        <div className="order-last flex justify-between lg:order-none">
          <dt className="text-muted">
            <span className="lg:hidden">{t(($) => $.gateway.includedVat)}</span>
            <span className="hidden lg:inline">{t(($) => $.gateway.vat)}</span>
          </dt>
          <dd>{amount(order.vat)}</dd>
        </div>
        <div className="flex items-center justify-between lg:mt-1 lg:border-t lg:border-border lg:pt-5">
          <dt className="text-base font-medium">{t(($) => $.gateway.total)}</dt>
          <dd className="text-3xl font-semibold">
            {t(($) => $.gateway.amount, order)}
          </dd>
        </div>
      </dl>
      <div>
        <p className="font-medium">{t(($) => $.gateway.recurring)}</p>
        <p className="mt-1 text-muted">
          {t(($) => $.gateway.renewal, {
            rate: yearly
              ? t(($) => $.gateway.annualRate, order)
              : t(($) => $.gateway.monthlyRate, order),
            date: date(order.renewal),
          })}
        </p>
      </div>
      <p className="hidden justify-between lg:flex">
        <span className="text-muted">{t(($) => $.gateway.order)}</span>
        {order.id}
      </p>
    </section>
  );
}
