import { useState } from "react";
import { toast } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { disciplineQueryOptions } from "@/entities/discipline/api/disciplinesQueryOptions";
import { useCopyCatalogDiscipline } from "@/entities/discipline/hooks/useCopyCatalogDiscipline";
import { useDisciplineGroups } from "@/entities/discipline/hooks/useDisciplineGroups";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  useSubscription,
  usePlusOffer,
} from "@/entities/subscription/hooks/useSubscription";
import { useTourActions } from "@/hooks/useTourActions";
import type { GoalSelection } from "@/lib/api/dogSelection";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  CATALOG,
  CUSTOM,
  disciplineChoices,
} from "@/features/dogs/lib/disciplineChoices";

import { useSaveDisciplineSelection } from "./useDogDisciplineMutations";

export type AssignDisciplineDialogProps = {
  dog: DogProfile;
  onClose: () => void;
  /**
   * The tour's variant (Figma O5): every discipline plus "Your own
   * discipline", which hands over to the new-discipline dialog.
   */
  onCustom?: () => void;
  /** Already picked (the disciplines page): opens on choosing goals. */
  disciplineId?: string;
};

export function useAssignDisciplineDialog({
  dog,
  onClose,
  onCustom,
  disciplineId: initialDisciplineId,
}: AssignDisciplineDialogProps) {
  const { t } = useTranslation();
  const { user } = useSession();
  const subscription = useSubscription();
  const offer = usePlusOffer();
  const selectGoals = (next: GoalSelection[]) => {
    if (
      subscription.data &&
      subscription.data.goalLimit !== null &&
      subscription.data.goals + next.length > subscription.data.goalLimit &&
      next.length > selection.length
    ) {
      offer({ reason: "goals", onSuccess: () => setSelection(next) });
    } else setSelection(next);
  };
  const [step, setStep] = useState(initialDisciplineId ? 2 : 1);
  const tour = useTourActions();
  const [picked, setPicked] = useState(initialDisciplineId ?? "");
  const [selection, setSelection] = useState<GoalSelection[]>([]);
  const disciplines = useDisciplineGroups();
  const copy = useCopyCatalogDiscipline();
  const { groups, isReady, disciplineId, expanded } = disciplineChoices(
    dog,
    disciplines.groups,
    picked,
    Boolean(onCustom),
    t,
  );
  const detail = useQuery(
    disciplineQueryOptions(
      user?.id,
      disciplineId === CUSTOM || disciplineId.startsWith(CATALOG)
        ? ""
        : disciplineId,
    ),
  );
  const save = useSaveDisciplineSelection(dog.id);
  const isBusy = save.isPending || copy.isPending;
  const exerciseCount = selection.reduce(
    (total, goal) => total + goal.exerciseIds.length,
    0,
  );
  const chooseDiscipline = (value: string) => {
    setPicked(value);
    setSelection([]);
    copy.reset();
  };
  const submit = async () => {
    if (step === 1) {
      if (disciplineId === CUSTOM) return onCustom?.();
      if (disciplineId.startsWith(CATALOG)) {
        try {
          // Resolves once the library holds the copy, so step 2
          // and a step back find it.
          const { id } = await copy.mutateAsync({
            key: disciplineId.slice(CATALOG.length),
            lng: disciplines.lng,
          });
          setPicked(id);
        } catch {
          return; // The error stays on step 1 for a retry.
        }
      }
      setStep(2);
      return;
    }
    try {
      await save.mutateAsync({ disciplineId, goals: selection });
      toast.success(t(($) => $.dogProfile.assignedToast));
      onClose();
      tour.complete("assignDiscipline");
    } catch {
      /* Error stays in the dialog for retry. */
    }
  };
  return {
    step,
    groups,
    isReady,
    disciplineId,
    expanded,
    disciplines,
    detail,
    isBusy,
    selection,
    exerciseCount,
    isCopyError: copy.isError,
    isSaveError: save.isError,
    isSaving: save.isPending,
    chooseDiscipline,
    selectGoals,
    submit,
    back: () => (step === 1 ? onClose() : setStep(1)),
  };
}
