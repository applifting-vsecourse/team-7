import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { sharedDogQueryOptions } from "@/features/sharing/api/shareQueryOptions";
import { SharedDogView } from "@/features/sharing/components/SharedDogView";
import { SharedError } from "@/features/sharing/components/SharedError";
import { SharedLayout } from "@/features/sharing/components/SharedLayout";
import { SharedNotFound } from "@/features/sharing/components/SharedNotFound";
import { SharedSkeleton } from "@/features/sharing/components/SharedSkeleton";
import { isNotFound } from "@/features/sharing/lib/isNotFound";

// Public: a trainer opens the link without an account.
export const Route = createFileRoute("/s/$token")({
  component: SharedDogPage,
});

function SharedDogPage() {
  const { token } = Route.useParams();
  const { user, isPending: sessionPending } = useSession();
  const query = useQuery(
    sharedDogQueryOptions(token, user?.id, sessionPending),
  );
  if (query.isPending) return <SharedSkeleton />;
  if (query.isError) {
    if (isNotFound(query.error)) return <SharedNotFound />;
    return <SharedError onRetry={() => void query.refetch()} />;
  }
  return (
    <SharedLayout title={query.data.dog.name} viewer={query.data.viewer}>
      <SharedDogView token={token} data={query.data} />
    </SharedLayout>
  );
}
