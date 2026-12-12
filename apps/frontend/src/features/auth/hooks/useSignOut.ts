import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { authKeys } from "@/lib/auth-keys";

import { signOut } from "@/features/auth/api/authMutations";

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: () => signOut().then(() => undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
      await navigate({ to: "/login" });
    },
  });
}
