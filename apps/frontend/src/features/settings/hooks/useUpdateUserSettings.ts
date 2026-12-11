import type { UserSettings } from "../schemas/userSettingsSchema";
import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import {
  updateUserSettings,
  userSettingsQueryOptions,
} from "../api/userSettingsQueryOptions";

export function useUpdateUserSettings(
  userId: string,
  onSaved: (settings: UserSettings) => void,
) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateUserSettings,
    onSuccess: (saved) => {
      onSaved(saved);
      client.setQueryData(userSettingsQueryOptions(userId).queryKey, saved);
      toast.success(t(($) => $.settings.saved));
    },
  });
}
