import type { EmailLanguage } from "../messages";
import * as React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Heading,
  Html,
  Hr,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import { EmailHead } from "../components/email-head";
import { receiptText } from "../receipt-messages";
import { emailTheme as theme } from "../theme";

interface ReceiptProps {
  language: EmailLanguage;
  url: string;
  id: number;
  date: string;
  from: string;
  through: string;
  billingPeriod: "monthly" | "yearly";
  amountCzk: number;
  cardLast4: string;
}

export function PaymentReceipt({
  language,
  url,
  id,
  date,
  from,
  through,
  billingPeriod,
  amountCzk,
  cardLast4,
}: ReceiptProps): React.JSX.Element {
  const t = receiptText(language);
  const format = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const details = [
    [t("plan"), t(billingPeriod)],
    [t("period"), format.formatRange(new Date(from), new Date(through))],
    [t("paid"), format.format(new Date(date))],
    [t("card"), `Visa •••• ${cardLast4}`],
    [t("number"), `TL-${date.slice(0, 4)}-${String(id).padStart(6, "0")}`],
  ];
  const message = t("message", { date: format.format(new Date(through)) });
  const paragraph = { fontSize: 16, lineHeight: "26px", margin: 0 };
  const divider = {
    border: "none",
    borderTop: `1px solid ${theme.border}`,
    margin: "16px 0",
  };
  return (
    <Html lang={language}>
      <EmailHead />
      <Preview>{message}</Preview>
      <Body
        style={{
          margin: 0,
          backgroundColor: theme.background,
          color: theme.foreground,
          fontFamily: theme.fontSans,
        }}
      >
        <Container
          className="receipt"
          style={{ maxWidth: 624, padding: 32, margin: "0 auto" }}
        >
          <Text
            style={{
              fontFamily: theme.fontLogo,
              fontSize: 32,
              lineHeight: "40px",
              letterSpacing: "-0.5px",
              margin: "0 0 24px",
            }}
          >
            TrainLoop
          </Text>
          <Section
            className="receipt-content"
            style={{
              backgroundColor: theme.surface,
              borderRadius: 24,
              padding: 32,
            }}
          >
            <span
              style={{
                display: "inline-block",
                fontSize: 14,
                fontWeight: 500,
                lineHeight: "20px",
                padding: "2px 10px",
                borderRadius: theme.radius,
                color: theme.successSoftForeground,
                backgroundColor: theme.successSoft,
              }}
            >
              {t("title")}
            </span>
            <Heading
              as="h1"
              style={{
                fontSize: 24,
                lineHeight: "32px",
                fontWeight: 600,
                letterSpacing: "-0.6px",
                margin: "12px 0 16px",
              }}
            >
              {t("subject")}
            </Heading>
            <Text style={paragraph}>
              {t("greeting")}
              <br />
              {message}
            </Text>
            <Hr style={divider} />
            {details.map(([label, value]) => (
              <Row key={label} style={{ fontSize: 14, lineHeight: "24px" }}>
                <Column
                  style={{ color: theme.muted, padding: "4px 12px 4px 0" }}
                >
                  {label}
                </Column>
                <Column align="right" style={{ fontWeight: 500 }}>
                  {value}
                </Column>
              </Row>
            ))}
            <Hr style={divider} />
            <Row style={{ lineHeight: "28px" }}>
              <Column style={{ fontWeight: 500 }}>{t("amount")}</Column>
              <Column align="right" style={{ fontSize: 20, fontWeight: 600 }}>
                {t("price", { amount: amountCzk })}
              </Column>
            </Row>
            <Section style={{ paddingTop: 24 }}>
              <Button
                className="email-button"
                href={url}
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentForeground,
                  padding: "12px 24px",
                  borderRadius: 24,
                  fontSize: 16,
                  lineHeight: "24px",
                  fontWeight: 500,
                }}
              >
                {t("view")}
              </Button>
            </Section>
            <Text style={{ ...paragraph, margin: "24px 0 0" }}>
              {t("closing")}
              <br />
              {t("team")}
            </Text>
          </Section>
          <Text
            style={{
              color: theme.muted,
              fontSize: 14,
              lineHeight: "24px",
              margin: "24px 0 0",
            }}
          >
            {t("footer")}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default PaymentReceipt;
