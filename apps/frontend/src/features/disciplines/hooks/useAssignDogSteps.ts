import { useState } from "react";
import { toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { pluralForm } from "@/lib/plural";

import { useSession } from "@/features/auth/hooks/useSession";
import type { DisciplineDetail } from "@/features/disciplines/api/disciplinesQueryOptions";
import type {
  useAssignDiscipline,
  AssignedGoal,
} from "@/features/disciplines/hooks/useLibraryMutations";
import type { Dog } from "@/features/dogs/api/dogsQueryOptions";
import { useDogs } from "@/features/dogs/hooks/useDogs";
import {
  usePlusOffer,
  useSubscription,
} from "@/features/subscription/hooks/useSubscription";

export function useAssignDogSteps(
  discipline: DisciplineDetail,
  assign: ReturnType<typeof useAssignDiscipline>,
  onClose: () => void,
) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const dogsQuery = useDogs(user?.id);
  const subscription = useSubscription();
  const offer = usePlusOffer();
  const assignedIds = new Set(discipline.dogs.map((dog) => dog.id));
  const availableDogs =
    dogsQuery.data?.filter((dog) => !dog.locked && !assignedIds.has(dog.id)) ??
    [];
  const [dogId, setDogId] = useState<string | null>(null);
  const [step, setStep] = useState<"dog" | "goals">("dog");
  // Preselect the first dog so the common case is one click.
  const selectedDog =
    availableDogs.find((dog) => dog.id === dogId) ?? availableDogs[0];

  const submit = (dog: Dog, goals: AssignedGoal[]) => {
    if (
      subscription.data &&
      subscription.data.goalLimit !== null &&
      subscription.data.goals + goals.length > subscription.data.goalLimit
    ) {
      offer({ reason: "goals", onSuccess: () => save(dog, goals) });
      return;
    }
    save(dog, goals);
  };
  const save = (dog: Dog, goals: AssignedGoal[]) => {
    const exerciseCount = goals.reduce(
      (sum, goal) => sum + goal.exerciseIds.length,
      0,
    );
    assign.mutate(
      { disciplineId: discipline.id, dogId: dog.id, goals },
      {
        onSuccess: () => {
          onClose();
          const id = toast.success(
            t(($) => $.disciplines.assignDialog.toastTitle, {
              discipline: discipline.name,
              dog: dog.name,
            }),
            {
              description: t(
                ($) =>
                  $.disciplines.assignDialog.toastDescription[
                    pluralForm(goals.length)
                  ],
                {
                  goals: t(
                    ($) => $.disciplines.goalCount[pluralForm(goals.length)],
                    { count: goals.length },
                  ),
                  exercises: t(
                    ($) =>
                      $.disciplines.exerciseCount[pluralForm(exerciseCount)],
                    { count: exerciseCount },
                  ),
                },
              ),
              actionProps: {
                children: t(($) => $.disciplines.assignDialog.goToDog),
                onPress: () => {
                  toast.close(id);
                  void navigate({
                    to: ROUTES.dog,
                    params: { dogId: dog.id },
                  });
                },
              },
            },
          );
        },
      },
    );
  };
  return {
    dogsQuery,
    assignedIds,
    availableDogs,
    selectedDog,
    setDogId,
    step,
    submit,
    next: () => setStep("goals"),
    back: () => {
      assign.reset();
      setStep("dog");
    },
  };
}
