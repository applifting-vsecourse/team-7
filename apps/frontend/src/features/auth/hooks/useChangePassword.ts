import { useMutation } from "@tanstack/react-query";

import { changePassword } from "@/features/auth/api/authMutations";

export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
  });
}
