import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { signOut } from "@/features/auth/api/authMutations";

export function useSignOutToReauthenticate() {
  const client = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    networkMode: "always",
    mutationFn: async () => {
      const { error } = await signOut();
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      client.clear();
      await navigate({ to: "/login", search: { from: "/settings" } });
    },
  });
}
