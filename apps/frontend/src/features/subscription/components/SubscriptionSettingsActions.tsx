import { CircleXmark } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";

type Props = Pick<ReturnType<typeof useSubscriptionSettings>, "open">;

export function SubscriptionSettingsActions({ open }: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row">
      <Button
        size="sm"
        variant="secondary"
        className="w-full sm:w-auto"
        onPress={() => open("card")}
      >
        {t(($) => $.subscription.changeCard)}
      </Button>
      <Button
        size="sm"
        variant="danger-soft"
        className="w-full sm:w-auto"
        onPress={() => open("cancel")}
      >
        <CircleXmark className="size-4" aria-hidden="true" />
        {t(($) => $.subscription.cancel)}
      </Button>
    </div>
  );
}
