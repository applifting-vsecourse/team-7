import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { authKeys } from "@/lib/auth-keys";

import { sendVerificationEmail } from "@/features/auth/api/authMutations";
import {
  cancelRegistration,
  completeRegistration,
  pendingConsentOptions,
} from "@/features/auth/api/registrationConsent";
import { toNavigationOptions } from "@/features/auth/lib/redirect";

export function useCompleteRegistration() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: completeRegistration,
    onSuccess: async ({ callbackURL }) => {
      client.removeQueries({ queryKey: pendingConsentOptions().queryKey });
      await client.invalidateQueries({ queryKey: authKeys.session() });
      await navigate(toNavigationOptions(callbackURL));
    },
  });
}

export function useCancelRegistration() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    networkMode: "always",
    mutationFn: cancelRegistration,
    onSuccess: async () => {
      client.removeQueries({ queryKey: pendingConsentOptions().queryKey });
      await navigate({ to: ROUTES.login });
    },
  });
}

export function useSendVerificationEmail(redirectTo: string) {
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (email: string) => sendVerificationEmail(email, redirectTo),
    onSuccess: () => toast.success(t(($) => $.auth.verifyEmail.sent)),
    onError: () => toast.danger(t(($) => $.auth.verifyEmail.failed)),
  });
}
