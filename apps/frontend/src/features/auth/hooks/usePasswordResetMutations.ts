import { useMutation } from "@tanstack/react-query";

import {
  requestPasswordReset,
  resetPassword,
} from "@/features/auth/api/authMutations";

export function useRequestPasswordReset() {
  return useMutation({
    networkMode: "always",
    mutationFn: requestPasswordReset,
  });
}

export function useResetPassword(token: string) {
  return useMutation({
    networkMode: "always",
    mutationFn: (password: string) => resetPassword(token, password),
  });
}
