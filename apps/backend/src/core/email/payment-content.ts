import type { EmailLanguage } from "./messages";
import type { PaymentMethod } from "@/generated/prisma/enums";
import { receiptText } from "./receipt-messages";

export type PaymentStatus =
  | { kind: "paid"; date: string; id: number }
  | { kind: "failed"; deadline: string }
  | { kind: "reminder"; deadline: string }
  | { kind: "ended"; deadline: string; dogs: number; limit: number };

export interface ReceiptProps {
  language: EmailLanguage;
  url: string;
  from: string;
  through: string;
  billingPeriod: "monthly" | "yearly";
  amountCzk: number;
  method: PaymentMethod;
  cardLast4: string;
  status: PaymentStatus;
}

type Detail = [string, string, boolean?];

export function paymentContent({
  language,
  from,
  through,
  billingPeriod,
  amountCzk,
  method,
  cardLast4,
  status,
}: ReceiptProps): {
  heading: string;
  message: string;
  followUp?: string;
  details: Detail[];
  button: string;
  footer: string;
} {
  const t = receiptText(language);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, { timeZone: "UTC", ...options });
  const full = format({ dateStyle: "medium" });
  const short = format({
    day: "numeric",
    month: language === "cs" ? "numeric" : "short",
  });
  const start = new Date(from);
  const end = new Date(through);
  const range =
    language === "cs"
      ? `${(from.slice(0, 4) === through.slice(0, 4) ? short : full).format(start)} – ${full.format(end)}`
      : full.formatRange(start, end);
  const period =
    billingPeriod === "monthly"
      ? format({ month: "long" }).format(start)
      : range;
  const details: Detail[] = [
    [t("plan"), t(billingPeriod)],
    [t("period"), range],
    [t("amount"), t("price", { amount: amountCzk })],
  ];
  const card: Detail = [t("card"), `Visa •••• ${cardLast4}`];
  if (status.kind === "paid") {
    const paidWith: Detail =
      method === "card" ? card : [t("method"), t(method)];
    details.push([t("paid"), full.format(new Date(status.date))], paidWith, [
      t("number"),
      `TL-${status.date.slice(0, 4)}-${String(status.id).padStart(6, "0")}`,
    ]);
    return {
      heading: t("title"),
      message: t("message", { date: full.format(end) }),
      details,
      button: t("view"),
      footer: t("footer"),
    };
  }
  const deadline = full.format(new Date(status.deadline));
  const heading = t(status.kind);
  if (status.kind === "ended") {
    const { dogs, limit } = status;
    const summary: Detail[] = [
      [t("plan"), t("free")],
      [t("active"), t("usage", { dogs: Math.min(dogs, limit), limit })],
      [t("locked"), String(Math.max(0, dogs - limit))],
    ];
    return {
      heading,
      message: t("downgraded", { period, deadline }),
      details: summary,
      button: t("restore"),
      footer: t("endedFooter"),
    };
  }
  details.push([t("due"), deadline, true], card);
  const common = {
    heading,
    details,
    button: t("pay"),
    footer: t("plusFooter"),
  };
  if (status.kind === "reminder")
    return { ...common, message: t("unpaid", { period, deadline }) };
  return {
    ...common,
    message: t("failure"),
    followUp: t("instructions", { deadline }),
  };
}
