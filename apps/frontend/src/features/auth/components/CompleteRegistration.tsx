import { useState } from "react";
import { Alert, Button, Form } from "@heroui/react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { AuthLayout } from "@/components/AuthLayout";
import { authKeys } from "@/lib/auth-keys";

import {
  cancelRegistration,
  completeRegistration,
  pendingConsentOptions,
} from "@/features/auth/api/registrationConsent";
import { RegistrationConsent } from "@/features/auth/components/RegistrationConsent";
import { useRegistrationConsent } from "@/features/auth/hooks/useRegistrationConsent";
import { toNavigationOptions } from "@/features/auth/lib/redirect";

export function CompleteRegistration() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const consent = useRegistrationConsent();
  const pending = useQuery(pendingConsentOptions());
  const [cancelError, setCancelError] = useState(false);
  const complete = useMutation({
    mutationFn: () => completeRegistration(consent.accepted),
    onSuccess: async ({ callbackURL }) => {
      queryClient.removeQueries({ queryKey: pendingConsentOptions().queryKey });
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
      await navigate(toNavigationOptions(callbackURL));
    },
  });
  const cancel = async () => {
    try {
      await cancelRegistration();
      queryClient.removeQueries({ queryKey: pendingConsentOptions().queryKey });
      await navigate({ to: ROUTES.login });
    } catch {
      setCancelError(true);
    }
  };
  const expired = !pending.isPending && !pending.data;
  return (
    <AuthLayout
      title={t(($) => $.auth.consent.completeTitle)}
      backTo={ROUTES.login}
      onBack={cancel}
      footer={null}
    >
      {pending.data ? (
        <p className="leading-7">
          {t(($) => $.auth.consent.completeDescription, {
            email: pending.data.email,
            provider: "Google",
          })}
        </p>
      ) : null}
      {expired || complete.isError || cancelError ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {expired
                ? t(($) => $.auth.consent.expired)
                : t(($) => $.auth.consent.failed)}
            </Alert.Title>
          </Alert.Content>
        </Alert>
      ) : null}
      <Form
        validationBehavior="aria"
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (consent.validate() && !complete.isPending && pending.data) {
            complete.mutate();
          }
        }}
      >
        <RegistrationConsent
          consent={consent}
          isDisabled={complete.isPending || expired}
        />
        <Button
          type="submit"
          size="lg"
          fullWidth
          isPending={complete.isPending}
          isDisabled={complete.isPending || pending.isPending || expired}
        >
          {t(($) => $.auth.consent.completeTitle)}
        </Button>
      </Form>
    </AuthLayout>
  );
}
