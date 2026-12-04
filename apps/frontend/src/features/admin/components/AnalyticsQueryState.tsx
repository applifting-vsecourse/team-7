import { Alert, Button, Spinner } from "@heroui/react";
import { useTranslation } from "react-i18next";

/** Loading and error states of an analytics section; nothing once loaded. */
export function AnalyticsQueryState({
  isPending,
  isError,
  error,
  onRetry,
}: {
  isPending: boolean;
  isError: boolean;
  error: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (isPending) {
    return (
      <div className="flex justify-center py-8">
        <Spinner aria-label={t(($) => $.analytics.loading)} />
      </div>
    );
  }
  if (!isError) return null;
  return (
    <div className="flex animate-enter flex-col items-start gap-3">
      <Alert status="danger">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{error}</Alert.Title>
        </Alert.Content>
      </Alert>
      <Button variant="secondary" onPress={onRetry}>
        {t(($) => $.analytics.retry)}
      </Button>
    </div>
  );
}
