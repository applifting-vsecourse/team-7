import { useMutation, useQueryClient } from "@tanstack/react-query";

import { authKeys } from "@/lib/auth-keys";

import { signIn } from "../api/authMutations";

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: signIn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
    },
  });
}
