import { keyFromSelector } from "i18next";

import { ROUTES } from "@/app/routes";
import { messageSelectors } from "@/i18n/messages";

import { authClient } from "@/features/auth/lib/auth-client";
import { authErrorMessage } from "@/features/auth/lib/auth-error";
import { toAbsoluteUrl, toRelativeUrl } from "@/features/auth/lib/redirect";

export async function sendVerificationEmail(email: string, redirectTo: string) {
  const { error } = await authClient.sendVerificationEmail({
    email,
    callbackURL: toAbsoluteUrl(redirectTo),
  });
  if (error) throw new Error(error.message);
}

export async function requestPasswordReset(email: string) {
  const { error } = await authClient.requestPasswordReset({
    email,
    redirectTo: toRelativeUrl(ROUTES.resetPassword),
  });
  if (error) throw new Error(keyFromSelector(messageSelectors.resetFailed));
}

export async function resetPassword(token: string, password: string) {
  const { error } = await authClient.resetPassword({
    token,
    newPassword: password,
  });
  if (error) {
    throw new Error(
      authErrorMessage(error, messageSelectors.newPasswordFailed),
    );
  }
}

export function startGoogleSignIn(redirectTo: string, consent?: boolean) {
  return authClient.signIn.social({
    provider: "google",
    callbackURL: toAbsoluteUrl(redirectTo),
    errorCallbackURL: toAbsoluteUrl(ROUTES.login),
    ...(consent === undefined ? {} : { additionalData: { consent } }),
  });
}

export const signOut = () => authClient.signOut();

export const deleteAccount = (password?: string) =>
  authClient.deleteUser(password === undefined ? undefined : { password });

type SignInInput = {
  email: string;
  password: string;
  rememberMe?: boolean;
};

export async function signIn({
  email,
  password,
  rememberMe = false,
}: SignInInput) {
  const { error } = await authClient.signIn.email({
    email,
    password,
    rememberMe,
  });
  if (error) {
    throw new Error(authErrorMessage(error, messageSelectors.signInFailed));
  }
}

export type SignUpInput = {
  name: string;
  email: string;
  password: string;
  consent: boolean;
};

export async function signUp(input: SignUpInput) {
  // BetterAuth handles the whole flow (and signs the user in by default)
  const { error } = await authClient.signUp.email({
    name: input.name,
    email: input.email,
    password: input.password,
    callbackURL: toAbsoluteUrl(ROUTES.overview),
    fetchOptions: { body: { consent: input.consent } },
  });
  if (error) {
    throw new Error(authErrorMessage(error, messageSelectors.signUpFailed));
  }
}

type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export async function changePassword(input: ChangePasswordInput) {
  const { error } = await authClient.changePassword({
    ...input,
    revokeOtherSessions: true,
  });
  if (error) {
    throw new Error(
      keyFromSelector(
        error.code === "INVALID_PASSWORD"
          ? messageSelectors.currentPasswordInvalid
          : messageSelectors.changePasswordFailed,
      ),
    );
  }
}

export async function updateAccountName(name: string) {
  const { error } = await authClient.updateUser({ name });
  if (error) {
    throw new Error(keyFromSelector(messageSelectors.profileUpdateFailed));
  }
}

export const requestEmailChange = (newEmail: string, callbackURL: string) =>
  authClient.changeEmail({ newEmail, callbackURL });
