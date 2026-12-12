import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { ExerciseProgress } from "@/features/events/components/ExerciseProgress";
import {
  sharedDogQueryOptions,
  sharedExerciseQueryOptions,
} from "@/features/sharing/api/shareQueryOptions";
import { SharedError } from "@/features/sharing/components/SharedError";
import { SharedExerciseView } from "@/features/sharing/components/SharedExerciseView";
import { SharedLayout } from "@/features/sharing/components/SharedLayout";
import { SharedNotFound } from "@/features/sharing/components/SharedNotFound";
import { SharedSkeleton } from "@/features/sharing/components/SharedSkeleton";
import { isNotFound } from "@/features/sharing/lib/isNotFound";

// Public, like the shared dog page it is opened from (Figma SH4b).
export const Route = createFileRoute("/s/$token_/exercises/$exerciseId")({
  component: SharedExercisePage,
});

function SharedExercisePage() {
  const { token, exerciseId } = Route.useParams();
  // The dog page's data carries the ribbon (who shares, owner preview).
  const { user, isPending: sessionPending } = useSession();
  const shared = useQuery(
    sharedDogQueryOptions(token, user?.id, sessionPending),
  );
  const detail = useQuery(sharedExerciseQueryOptions(token, exerciseId));
  if (shared.isPending || detail.isPending) return <SharedSkeleton />;
  const error = shared.error ?? detail.error;
  if (shared.isError || detail.isError) {
    if (isNotFound(error)) return <SharedNotFound />;
    return (
      <SharedError
        onRetry={() => {
          void shared.refetch();
          void detail.refetch();
        }}
      />
    );
  }
  return (
    <SharedLayout title={detail.data.exercise.name} viewer={shared.data.viewer}>
      <SharedExerciseView
        ExerciseProgress={ExerciseProgress}
        token={token}
        shared={shared.data}
        detail={detail.data}
        updatedAt={detail.dataUpdatedAt}
      />
    </SharedLayout>
  );
}
