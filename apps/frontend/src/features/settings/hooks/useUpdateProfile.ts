import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  requestEmailChange,
  updateAccountName,
} from "@/features/auth/api/authMutations";
import {
  authSessionQueryOptions,
  type Session,
} from "@/features/auth/api/authSessionQueryOptions";
import { pendingEmailChangeQueryOptions } from "@/features/settings/api/pendingEmailChangeQueryOptions";

type UpdateProfileInput = {
  name: string;
  newEmail?: string;
  callbackURL: string;
};

export function useUpdateProfile(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, newEmail, callbackURL }: UpdateProfileInput) => {
      await updateAccountName(name);
      client.setQueryData<Session>(
        authSessionQueryOptions().queryKey,
        (previous) =>
          previous
            ? { ...previous, user: { ...previous.user, name } }
            : previous,
      );
      if (newEmail) {
        try {
          const changed = await requestEmailChange(newEmail, callbackURL);
          if (changed.error) {
            return { emailChangeFailed: true, requestedEmail: null };
          }
        } catch {
          return { emailChangeFailed: true, requestedEmail: null };
        }
      }
      return { emailChangeFailed: false, requestedEmail: newEmail ?? null };
    },
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries(authSessionQueryOptions()),
        client.invalidateQueries({
          queryKey: pendingEmailChangeQueryOptions(userId).queryKey,
        }),
      ]);
    },
  });
}
