import {
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  type Onboarding,
  type OnboardingPatch,
  onboardingKey,
  onboardingQueryOptions,
} from "@/entities/onboarding/api/onboardingQueryOptions";
import { canAddToHomeScreen } from "@/entities/onboarding/lib/install";
import {
  STEP_IDS,
  type StepId,
  tourSteps,
} from "@/entities/onboarding/lib/steps";

import { useSession } from "@/features/auth/hooks/useSession";

import {
  onboardingUpdateKey,
  useUpdateOnboarding,
} from "./useUpdateOnboarding";

/** The first-login tour (#72): its step, kept on the server, and the moves. */
export function useTour() {
  const { user } = useSession();
  const client = useQueryClient();
  const key = onboardingKey(user?.id);
  const query = useQuery(onboardingQueryOptions(user?.id));
  const mutationKey = onboardingUpdateKey(user?.id);
  const update = useUpdateOnboarding(user?.id);
  // Moves not saved yet win over whatever the server answered before them.
  const pending = useMutationState({
    filters: { mutationKey, status: "pending" },
    select: (mutation) => mutation.state.variables as OnboardingPatch,
  });

  const data =
    query.data &&
    pending.reduce<Onboarding>(
      (merged, patch) => ({ ...merged, ...patch }),
      query.data,
    );
  const saved = STEP_IDS.find((id) => id === data?.step);
  // A new user without a dog gets the welcome once; leaving it is remembered.
  const step: StepId | null =
    data?.status === "active"
      ? (saved ?? "welcome")
      : data?.status === "pending" && !data.hasDog
        ? "welcome"
        : null;
  const steps = tourSteps(canAddToHomeScreen());

  const go = (next: StepId) => update.mutate({ status: "active", step: next });
  const finish = () => update.mutate({ status: "completed", step: null });
  const next = () => {
    const following = steps[steps.indexOf(step!) + 1];
    if (following) go(following);
    else finish();
  };

  return {
    data,
    step,
    steps,
    isFetching: query.isFetching,
    go,
    next,
    finish,
    leave: () => update.mutate({ status: "dismissed" }),
    hideCard: () => update.mutate({ cardHidden: true }),
    /** A dialog reports its saved action; only the current step moves on. */
    complete: (from: StepId) => {
      if (step !== from) return;
      // The exercise just planned is fetched anew; until then the tour mustn't
      // point at an older one (or at nothing).
      if (from === "schedule") {
        client.setQueryData<Onboarding>(
          key,
          (old) => old && { ...old, eventId: null, eventStartsAt: null },
        );
      }
      next();
    },
    /** "Continue the tour" (O12): the first item not done yet. */
    resume: () =>
      go(
        !data?.hasDog
          ? "addDog"
          : !data.hasDiscipline
            ? "assignDiscipline"
            : "openCalendar",
      ),
  };
}
