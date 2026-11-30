import { useState } from "react";
import { Link } from "@heroui/react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { keyFromSelector } from "i18next";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { ROUTES } from "@/app/routes";
import { AuthLayout } from "@/components/AuthLayout";
import { messageSelectors } from "@/i18n/messages";

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions";
import { CompleteRegistration } from "@/features/auth/components/CompleteRegistration";
import { GoogleSignIn } from "@/features/auth/components/GoogleSignIn";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { useRegistrationConsent } from "@/features/auth/hooks/useRegistrationConsent";
import { useSignUp } from "@/features/auth/hooks/useSignUp";

export const Route = createFileRoute("/signup")({
  component: SignUpPage,
  validateSearch: z.object({ complete: z.enum(["true"]).optional() }),
  loader: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(
      authSessionQueryOptions(),
    );
    if (!session) return;
    throw redirect({ to: ROUTES.overview });
  },
});

function SignUpPage() {
  const { complete } = Route.useSearch();
  return complete ? <CompleteRegistration /> : <RegistrationPage />;
}

function RegistrationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const signUp = useSignUp();
  const consent = useRegistrationConsent();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (values: {
    email: string;
    name: string;
    password: string;
  }) => {
    setErrorMessage(null);
    try {
      await signUp.mutateAsync({
        email: values.email,
        password: values.password,
        name: values.name,
        consent: consent.accepted,
      });
      await navigate({ to: ROUTES.overview });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : keyFromSelector(messageSelectors.signUpFailed),
      );
    }
  };

  return (
    <AuthLayout
      title={t(($) => $.auth.createAccount)}
      backTo={ROUTES.login}
      footer={
        <>
          {t(($) => $.auth.existingAccount)}{" "}
          <Link href={ROUTES.login} className="font-medium text-foreground">
            {t(($) => $.auth.signIn)}
          </Link>
        </>
      }
    >
      <SignUpForm
        isLoading={signUp.isPending}
        consent={consent}
        errorMessage={errorMessage}
        onSubmit={handleSubmit}
      />
      <GoogleSignIn
        redirectTo={ROUTES.overview}
        consent={consent}
        separator="before"
        onError={setErrorMessage}
      />
    </AuthLayout>
  );
}
