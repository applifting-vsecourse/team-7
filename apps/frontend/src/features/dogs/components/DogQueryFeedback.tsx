import type { ComponentProps } from "react";

import { QueryFeedback } from "@/components/QueryFeedback";
import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";

import { ArchivedDogLocked } from "./ArchivedDogLocked";

type Props = ComponentProps<typeof QueryFeedback> & { dogId: string };

export function DogQueryFeedback({ dogId, query, ...props }: Props) {
  if (query.isError && subscriptionError(query.error) === "dogArchived") {
    return <ArchivedDogLocked dogId={dogId} />;
  }
  return <QueryFeedback query={query} {...props} />;
}
