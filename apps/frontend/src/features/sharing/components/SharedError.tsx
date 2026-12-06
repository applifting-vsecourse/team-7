import { CircleExclamation } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { SharedLayout } from "./SharedLayout";
import { SharedState } from "./SharedState";

/** SH11: network or server error; the page can be loaded again. */
export function SharedError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <SharedLayout>
      <div className="flex flex-1 items-center justify-center py-10">
        <SharedState
          headingLevel="h1"
          icon={<CircleExclamation className="size-8" aria-hidden="true" />}
          title={t(($) => $.sharing.errorTitle)}
          description={t(($) => $.sharing.errorDescription)}
          action={<Button onPress={onRetry}>{t(($) => $.dogs.retry)}</Button>}
        />
      </div>
    </SharedLayout>
  );
}
