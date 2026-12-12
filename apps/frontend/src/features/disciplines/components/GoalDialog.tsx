import { ChartLine } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { ContextLine } from "@/components/ContextLine";
import type { Goal } from "@/entities/discipline/api/disciplinesQueryOptions";
import { LibraryItemDialog } from "@/entities/discipline/components/LibraryItemDialog";
import {
  useCreateGoal,
  useUpdateGoal,
} from "@/entities/discipline/hooks/useLibraryMutations";

import { type DialogState } from "./libraryDialogState";

export function GoalDialog({
  discipline,
  goal,
  ...state
}: DialogState & {
  discipline: { id: string; name: string };
  goal?: Pick<Goal, "id" | "name" | "criterion">;
}) {
  const { t } = useTranslation();
  const create = useCreateGoal();
  const update = useUpdateGoal();

  return (
    <LibraryItemDialog
      {...state}
      title={
        goal
          ? t(($) => $.disciplines.goalForm.editTitle)
          : t(($) => $.disciplines.goalForm.createTitle)
      }
      context={
        <ContextLine
          icon={
            <ChartLine
              className="size-4 shrink-0 text-accent"
              aria-hidden="true"
            />
          }
          label={t(($) => $.disciplines.goalForm.context)}
          value={discipline.name}
        />
      }
      labels={{
        name: t(($) => $.disciplines.goalForm.name),
        namePlaceholder: t(($) => $.disciplines.goalForm.namePlaceholder),
        text: t(($) => $.disciplines.goalForm.text),
        textPlaceholder: t(($) => $.disciplines.goalForm.textPlaceholder),
      }}
      submitLabel={
        goal
          ? t(($) => $.disciplines.save)
          : t(($) => $.disciplines.goalForm.submit)
      }
      defaultValues={goal && { name: goal.name, text: goal.criterion ?? "" }}
      isPending={create.isPending || update.isPending}
      onSubmit={async (values) => {
        if (goal) await update.mutateAsync({ id: goal.id, values });
        else await create.mutateAsync({ disciplineId: discipline.id, values });
        state.onOpenChange(false);
      }}
    />
  );
}
