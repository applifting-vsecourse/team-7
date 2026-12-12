import { Alert } from "@heroui/react";
import { useTranslation } from "react-i18next";

export function SubscriptionSaveError() {
  const { t } = useTranslation();
  return (
    <Alert status="danger">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{t(($) => $.subscription.saveError)}</Alert.Title>
      </Alert.Content>
    </Alert>
  );
}
