import { ArrowRotateRight } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions";
import { useSendVerificationEmail } from "@/features/auth/hooks/useRegistrationMutations";
import { toNavigationOptions } from "@/features/auth/lib/redirect";

export function VerifyEmailPrompt({
  redirectTo = ROUTES.overview,
}: {
  redirectTo?: string;
}) {
  const { t } = useTranslation();
  // The link is usually opened in another tab; coming back here rechecks the
  // session and lets the user in once the email is verified.
  const { data } = useQuery({
    ...authSessionQueryOptions(),
    refetchOnWindowFocus: "always",
  });
  const resend = useSendVerificationEmail(redirectTo);

  const user = data?.user;
  if (!user) return <Navigate to={ROUTES.login} />;
  if (user.emailVerified) {
    return <Navigate {...toNavigationOptions(redirectTo)} />;
  }

  return (
    <>
      <p className="text-center text-base leading-7 text-muted">
        {t(($) => $.auth.verifyEmail.description, { email: user.email })}
      </p>
      <Button
        size="lg"
        fullWidth
        isPending={resend.isPending}
        isDisabled={resend.isPending}
        onPress={() => resend.mutate(user.email)}
      >
        {resend.isPending ? (
          <ArrowRotateRight
            className="size-4 animate-spin"
            aria-hidden="true"
          />
        ) : null}
        {t(($) => $.auth.verifyEmail.resend)}
      </Button>
    </>
  );
}
