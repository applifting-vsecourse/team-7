import { useMutation, useQueryClient } from "@tanstack/react-query";

import { authKeys } from "@/lib/auth-keys";

import { signUp } from "@/features/auth/api/authMutations";
export type { SignUpInput } from "@/features/auth/api/authMutations";

export function useSignUp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: signUp,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
    },
  });
}
