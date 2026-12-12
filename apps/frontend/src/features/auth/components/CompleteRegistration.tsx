import { Alert, Button, Form } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { AuthLayout } from "@/components/AuthLayout";

import { pendingConsentOptions } from "@/features/auth/api/registrationConsent";
import { RegistrationConsent } from "@/features/auth/components/RegistrationConsent";
import { useRegistrationConsent } from "@/features/auth/hooks/useRegistrationConsent";
import {
  useCancelRegistration,
  useCompleteRegistration,
} from "@/features/auth/hooks/useRegistrationMutations";

export function CompleteRegistration() {
  const { t } = useTranslation();
  const consent = useRegistrationConsent();
  const pending = useQuery(pendingConsentOptions());
  const complete = useCompleteRegistration();
  const cancel = useCancelRegistration();
  const expired = !pending.isPending && !pending.data;
  return (
    <AuthLayout
      title={t(($) => $.auth.consent.completeTitle)}
      backTo={ROUTES.login}
      onBack={async () => {
        try {
          await cancel.mutateAsync();
        } catch {
          // The alert below shows the error.
        }
      }}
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
      {expired || complete.isError || cancel.isError ? (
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
            complete.mutate(consent.accepted);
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
