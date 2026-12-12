import { useMutation, useQueryClient } from "@tanstack/react-query";

import { copyCatalogDiscipline } from "@/entities/discipline/api/copyCatalogDiscipline";
import { disciplinesKey } from "@/entities/discipline/api/disciplinesQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";

/** Both pickers need the new library entry before moving on to goal selection. */
export function useCopyCatalogDiscipline() {
  const { user } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: copyCatalogDiscipline,
    onSuccess: () =>
      client.invalidateQueries({ queryKey: disciplinesKey(user?.id) }),
  });
}
