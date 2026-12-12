import { useQuery } from "@tanstack/react-query";

import { disciplineQueryOptions } from "@/entities/discipline/api/disciplinesQueryOptions";

export function useDiscipline(
  userId: string | undefined,
  disciplineId: string,
) {
  return useQuery(disciplineQueryOptions(userId, disciplineId));
}
