import type { EmailLanguage } from "../messages";
import * as React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Heading,
  Html,
  Img,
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
    [t("amount"), t("price", { amount: amountCzk })],
    [t("paid"), format.format(new Date(date))],
    [t("card"), `Visa •••• ${cardLast4}`],
    [t("number"), `TL-${date.slice(0, 4)}-${String(id).padStart(6, "0")}`],
  ];
  const paragraph = { fontSize: 16, lineHeight: "28px", margin: "12px 0" };
  return (
    <Html lang={language}>
      <EmailHead />
      <Preview>{t("subject")}</Preview>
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
          style={{ maxWidth: 600, padding: 32, margin: "0 auto" }}
        >
          <Text
            style={{
              fontFamily: theme.fontLogo,
              fontSize: 30,
              lineHeight: "40px",
              margin: "0 0 24px",
            }}
          >
            <Img
              src={new URL("/email/trainloop.svg", url).href}
              alt=""
              width="40"
              height="40"
              style={{
                display: "inline-block",
                verticalAlign: "middle",
                marginRight: 8,
              }}
            />
            TrainLoop
          </Text>
          <Section
            className="receipt-content"
            style={{
              backgroundColor: theme.surface,
              padding: 32,
              borderRadius: 24,
            }}
          >
            <Img
              src={new URL("/email/paid.svg", url).href}
              alt=""
              width="24"
              height="24"
              style={{
                padding: 12,
                borderRadius: 24,
                backgroundColor: theme.successSoft,
              }}
            />
            <Heading
              as="h1"
              style={{ fontSize: 30, lineHeight: "36px", margin: "12px 0" }}
            >
              {t("title")}
            </Heading>
            <Text style={paragraph}>{t("greeting")}</Text>
            <Text style={paragraph}>
              {t("message", { date: format.format(new Date(through)) })}
            </Text>
            <Section style={{ margin: "24px 0" }}>
              {details.map(([label, value]) => (
                <Row key={label} style={{ lineHeight: "28px" }}>
                  <Column style={{ padding: "6px 0" }}>{label}</Column>
                  <Column align="right" style={{ fontWeight: 500 }}>
                    {value}
                  </Column>
                </Row>
              ))}
            </Section>
            <Button
              className="email-button"
              href={url}
              style={{
                backgroundColor: theme.accent,
                color: theme.accentForeground,
                padding: "10px 16px",
                borderRadius: 24,
                fontWeight: 500,
              }}
            >
              {t("view")}
            </Button>
            <Text style={{ ...paragraph, margin: "24px 0 0" }}>
              {t("closing")}
              <br />
              {t("team")}
            </Text>
          </Section>
          <Text
            style={{ fontSize: 14, lineHeight: "24px", margin: "24px 0 0" }}
          >
            {t("footer")}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default PaymentReceipt;
