import { useState } from "react";
import { TrashBin } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { SettingsSectionHeader } from "@/components/SettingsSectionHeader";

import { DeleteAccountDialog } from "./DeleteAccountDialog";

export function DeleteAccountSettings({
  userId,
  email,
  hasPassword,
}: {
  userId: string;
  email: string;
  hasPassword: boolean;
}) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  return (
    <section
      aria-labelledby="delete-account-heading"
      className="flex w-full flex-col items-start gap-6"
    >
      <SettingsSectionHeader
        id="delete-account-heading"
        title={t(($) => $.settings.deleteHeading)}
        description={t(($) => $.settings.deleteDescription)}
      />
      <Button
        variant="danger-soft"
        className="w-full sm:w-auto"
        onPress={() => setOpen(true)}
      >
        <TrashBin className="size-4" aria-hidden="true" />
        {t(($) => $.settings.deleteAccount)}
      </Button>
      {isOpen && (
        <DeleteAccountDialog
          userId={userId}
          email={email}
          hasPassword={hasPassword}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
