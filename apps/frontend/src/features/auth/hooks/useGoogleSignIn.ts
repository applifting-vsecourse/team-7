import { useState } from "react";
import { keyFromSelector } from "i18next";

import { messageSelectors } from "@/i18n/messages";

import { startGoogleSignIn } from "@/features/auth/api/authMutations";
import { authErrorMessage } from "@/features/auth/lib/auth-error";

export function useGoogleSignIn(
  redirectTo: string,
  onError: (message: string) => void,
) {
  const [isPending, setIsPending] = useState(false);
  const signIn = async (consent?: boolean) => {
    setIsPending(true);
    try {
      // On success the browser leaves for the provider, so pending stays on.
      const { error } = await startGoogleSignIn(redirectTo, consent);
      if (!error) return;
      onError(authErrorMessage(error, messageSelectors.googleSignInFailed));
    } catch {
      onError(keyFromSelector(messageSelectors.googleSignInFailed));
    }
    setIsPending(false);
  };
  return { signIn, isPending };
}
