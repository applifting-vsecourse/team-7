import { Button } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { userSettingsQueryOptions } from "@/features/settings/api/userSettingsQueryOptions";

import { SettingsForm } from "./SettingsForm";

export function SettingsContent({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const query = useQuery(userSettingsQueryOptions(userId));
  if (query.isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.settings.loading)}
      </p>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.settings.loadError)}
        </p>
        <Button variant="secondary" onPress={() => void query.refetch()}>
          {t(($) => $.dogs.retry)}
        </Button>
      </div>
    );
  }
  return <SettingsForm userId={userId} settings={query.data} />;
}
