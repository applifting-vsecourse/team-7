import { useMutation } from "@tanstack/react-query";

import { changePassword } from "../api/authMutations";

export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
  });
}
