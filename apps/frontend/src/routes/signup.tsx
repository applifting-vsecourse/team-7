import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { ROUTES } from "@/app/routes";

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions";
import { CompleteRegistration } from "@/features/auth/components/CompleteRegistration";
import { RegistrationPage } from "@/features/auth/components/RegistrationPage";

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
