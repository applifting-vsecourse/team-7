import { useMutation } from "@tanstack/react-query";

import { deleteAccount } from "../api/authMutations";

export function useDeleteAccount() {
  return useMutation({ networkMode: "always", mutationFn: deleteAccount });
}
