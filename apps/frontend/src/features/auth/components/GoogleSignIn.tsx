import { Button, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { useGoogleSignIn } from "@/features/auth/hooks/useGoogleSignIn";

import { GoogleIcon } from "./GoogleIcon";

type GoogleSignInProps = {
  redirectTo: string;
  consent?: { accepted: boolean; validate: () => boolean };
  onError: (message: string) => void;
  /** Where the "or" divider sits relative to the button. */
  separator?: "before" | "after";
};

export function GoogleSignIn({
  redirectTo,
  consent,
  onError,
  separator = "after",
}: GoogleSignInProps) {
  const { t } = useTranslation();
  const { signIn, isPending } = useGoogleSignIn(redirectTo, onError);

  const divider = (
    <div className="flex items-center gap-4 text-sm text-muted">
      <Separator className="flex-1" />
      {t(($) => $.auth.or)}
      <Separator className="flex-1" />
    </div>
  );

  return (
    <>
      {separator === "before" ? divider : null}
      <Button
        variant="tertiary"
        size="lg"
        fullWidth
        isPending={isPending}
        isDisabled={isPending}
        onPress={() => {
          if (!consent || consent.validate()) void signIn(consent?.accepted);
        }}
      >
        <GoogleIcon />
        {t(($) => $.auth.continueWithGoogle)}
      </Button>
      {separator === "after" ? divider : null}
    </>
  );
}
