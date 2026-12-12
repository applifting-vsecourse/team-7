import { useMutation } from "@tanstack/react-query";

import { deleteAccount } from "@/features/auth/api/authMutations";

export function useDeleteAccount() {
  return useMutation({ networkMode: "always", mutationFn: deleteAccount });
}
