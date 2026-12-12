import { useQuery } from "@tanstack/react-query";

import { dogsQueryOptions } from "@/entities/dog/api/dogsQueryOptions";

export function useDogs(userId: string | undefined) {
  return useQuery(dogsQueryOptions(userId));
}
