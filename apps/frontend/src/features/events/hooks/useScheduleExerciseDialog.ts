import { useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useSetAtom } from "jotai";
import { useForm, useWatch } from "react-hook-form";

import { useSession } from "@/features/auth/hooks/useSession";
import { dogsQueryOptions } from "@/features/dogs/api/dogsQueryOptions";
import { addDogDialogOpenAtom } from "@/features/dogs/atoms/addDogDialogOpenAtom";
import { isPlannable } from "@/features/dogs/lib/exerciseStatus";
import { planningExercisesQueryOptions } from "@/features/events/api/eventsQueryOptions";
import {
  countPlannedOccurrences,
  groupPlanningExercises,
  planExerciseTimes,
  planLessonTime,
} from "@/features/events/lib/planningExercises";
import {
  futureScheduleSchema,
  type ScheduleValues,
} from "@/features/events/schemas/scheduleSchema";
import { useTour } from "@/features/onboarding/hooks/useTour";

import { isDuplicateTimeError } from "./useMoveEvent";
import { useScheduleExercises, useScheduleLesson } from "./useScheduleEvents";

export type ScheduleExerciseDialogProps = {
  date: Date;
  onClose: () => void;
  initialDogId?: string;
  initialExerciseId?: string;
  /** Listed first and the only one expanded (the overview's neglected warning). */
  initialDisciplineId?: string;
};

export function useScheduleExerciseDialog({
  date,
  onClose,
  initialDogId,
  initialExerciseId,
}: ScheduleExerciseDialogProps) {
  const { user } = useSession();
  const tour = useTour();
  const [today] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [step, setStep] = useState(initialDogId ? 2 : 1);
  // Figma L1/L2: an own exercise (3 steps) or a lesson with a trainer (2 steps).
  const [kind, setKind] = useState<"exercise" | "lesson">("exercise");
  const lesson = kind === "lesson";
  const lastStep = lesson ? 2 : 3;
  const openAddDog = useSetAtom(addDogDialogOpenAtom);
  const [dogId, setDogId] = useState(initialDogId ?? "");
  const [selected, setSelected] = useState<string[]>(
    initialExerciseId ? [initialExerciseId] : [],
  );
  const [selectionError, setSelectionError] = useState(false);
  const dogs = useQuery(dogsQueryOptions(user?.id));
  const exercises = useQuery(planningExercisesQueryOptions(user?.id, dogId));
  const dog = dogs.data?.find((item) => item.id === dogId);
  const selectedExercises = (exercises.data ?? []).filter(
    (item) =>
      selected.includes(item.id) && isPlannable(item.goalStatus, item.status),
  );
  const form = useForm<ScheduleValues>({
    resolver: zodResolver(futureScheduleSchema),
    defaultValues: { exercises: [] },
  });
  const onSaved = () => {
    onClose();
    tour.complete("schedule");
  };
  const save = useScheduleExercises(onSaved);
  const lessonForm = useForm<ScheduleValues>({
    resolver: zodResolver(futureScheduleSchema),
    defaultValues: { exercises: [] },
  });
  const saveLesson = useScheduleLesson(onSaved);
  const planned = useWatch({ control: form.control, name: "exercises" });
  const lessonPlanned = useWatch({
    control: lessonForm.control,
    name: "exercises",
  });
  const occurrenceCount = countPlannedOccurrences(
    lesson ? lessonPlanned : planned,
  );
  const isPending = save.isPending || saveLesson.isPending;
  const activeSave = lesson ? saveLesson : save;
  const selectedDate = format(date, "yyyy-MM-dd");
  const startDate = selectedDate < today ? today : selectedDate;
  const next = () => {
    if (
      (step === 1 && !dog) ||
      (step === 2 && selectedExercises.length === 0)
    ) {
      setSelectionError(true);
      return;
    }
    setSelectionError(false);
    if (lesson) {
      // Figma L3 defaults; values the handler already entered are kept.
      if (!lessonForm.getValues("exercises").length) {
        lessonForm.reset(planLessonTime(startDate));
      }
    } else if (step === 2) {
      form.reset(
        planExerciseTimes(
          selectedExercises,
          form.getValues("exercises"),
          startDate,
        ),
      );
    }
    setStep(step + 1);
  };
  const { groups, plannableCount } = groupPlanningExercises(
    exercises.data ?? [],
  );
  const toggle = (ids: string[], checked: boolean) => {
    setSelected((previous) =>
      checked
        ? [...new Set([...previous, ...ids])]
        : previous.filter((id) => !ids.includes(id)),
    );
    setSelectionError(false);
  };
  const selectDog = (id: string) => {
    setDogId(id);
    setSelected([]);
    form.reset({ exercises: [] });
    setSelectionError(false);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (step !== lastStep) {
      event.preventDefault();
      next();
    } else if (lesson) {
      void lessonForm.handleSubmit((values) =>
        saveLesson.mutate({ dogId, row: values.exercises[0]! }),
      )(event);
    } else {
      void form.handleSubmit((values) => save.mutate({ dogId, values }))(event);
    }
  };
  return {
    step,
    kind,
    lesson,
    dogId,
    dog,
    dogs,
    exercises,
    selectedExercises,
    selected,
    groups,
    plannableCount,
    today,
    lastStep,
    occurrenceCount,
    isPending,
    selectionError,
    exerciseControl: form.control,
    lessonControl: lessonForm.control,
    savingExercises: save.isPending,
    savingLesson: saveLesson.isPending,
    saveError: activeSave.isError,
    duplicateTime: isDuplicateTimeError(activeSave.error),
    repeatingLesson: Boolean(lessonPlanned[0]?.repeat),
    toggle,
    selectDog,
    submit,
    changeKind: (nextKind: typeof kind) => {
      setKind(nextKind);
      setSelectionError(false);
    },
    addDog: () => {
      onClose();
      openAddDog(true);
    },
    back: () => {
      if (step === 1) onClose();
      else {
        setSelectionError(false);
        setStep(step - 1);
      }
    },
  };
}
