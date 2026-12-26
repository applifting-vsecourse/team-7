import * as React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Heading,
  Html,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import { EmailHead } from "../components/email-head";
import { paymentContent, type ReceiptProps } from "../payment-content";
import { receiptText } from "../receipt-messages";
import { emailTheme as theme } from "../theme";

export function PaymentReceipt(props: ReceiptProps): React.JSX.Element {
  const { language, url } = props;
  const t = receiptText(language);
  const { heading, message, followUp, details, button, footer } =
    paymentContent(props);
  const paragraph = { fontSize: 16, lineHeight: "28px", margin: 0 };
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
            <Heading
              as="h1"
              style={{
                fontSize: 30,
                lineHeight: "36px",
                fontWeight: 600,
                margin: "0 0 12px",
              }}
            >
              {heading}
            </Heading>
            <Text style={paragraph}>{t("greeting")}</Text>
            <Text style={{ ...paragraph, marginTop: 12 }}>{message}</Text>
            {followUp && (
              <Text style={{ ...paragraph, marginTop: 12 }}>{followUp}</Text>
            )}
            {details.map(([label, value, danger], index) => {
              const cell = {
                fontSize: 16,
                lineHeight: "28px",
                paddingTop: index === 0 ? 24 : 12,
              };
              return (
                <Row key={label}>
                  <Column style={{ ...cell, paddingRight: 16 }}>{label}</Column>
                  <Column
                    align="right"
                    style={{
                      ...cell,
                      fontWeight: 500,
                      color: danger ? theme.danger : theme.foreground,
                    }}
                  >
                    {value}
                  </Column>
                </Row>
              );
            })}
            <Section style={{ paddingTop: 24 }}>
              <Button
                href={url}
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentForeground,
                  padding: "8px 16px",
                  borderRadius: 24,
                  fontSize: 16,
                  lineHeight: "24px",
                  fontWeight: 500,
                }}
              >
                {button}
              </Button>
            </Section>
            <Text style={{ ...paragraph, margin: "24px 0 0" }}>
              {t("closing")}
            </Text>
            <Text style={{ ...paragraph, marginTop: 8 }}>{t("team")}</Text>
          </Section>
          <Text
            style={{
              color: theme.foreground,
              fontSize: 14,
              lineHeight: "24px",
              margin: "24px 0 0",
            }}
          >
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default PaymentReceipt;
