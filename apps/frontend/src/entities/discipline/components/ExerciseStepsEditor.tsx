import { useId, useRef } from "react";
import { Plus } from "@gravity-ui/icons";
import { Alert, Button, Description } from "@heroui/react";
import { DropIndicator, GridList, useDragAndDrop } from "react-aria-components";
import { type Control, useFieldArray, useFormState } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { stepDropIndex } from "@/entities/discipline/lib/stepOrder";
import type { LibraryItemValues } from "@/entities/discipline/schemas/libraryItemSchema";
import { translateMessage } from "@/i18n/messages";
import { MAX_STEPS, newStepId } from "@/lib/exerciseSteps";
import { cn } from "@/lib/utils";

import { ExerciseStepRow } from "./ExerciseStepRow";

export function ExerciseStepsEditor({
  control,
  isDisabled,
}: {
  control: Control<LibraryItemValues>;
  isDisabled: boolean;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const pendingFocus = useRef<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const { errors } = useFormState({ control, name: "steps" });
  // Errors of the whole list (too many steps), not of one step.
  const listError = errors.steps?.root?.message ?? errors.steps?.message;
  const { fields, append, move, remove } = useFieldArray({
    control,
    name: "steps",
    keyName: "fieldKey",
  });
  const add = () => {
    if (isDisabled || fields.length >= MAX_STEPS) return;
    const id = newStepId();
    pendingFocus.current = id;
    append({ id, text: "" }, { shouldFocus: false });
  };
  // The removed row took its focused menu trigger along; keep focus in the list.
  const removeAt = (index: number) => {
    remove(index);
    requestAnimationFrame(() => {
      const inputs = sectionRef.current?.querySelectorAll("textarea") ?? [];
      (inputs[Math.min(index, inputs.length - 1)] ?? addRef.current)?.focus();
    });
  };
  const { dragAndDropHooks } = useDragAndDrop({
    isDisabled: isDisabled || fields.length < 2,
    getItems: (keys) =>
      fields.flatMap((step, index) =>
        keys.has(step.id)
          ? [
              {
                "text/plain": t(($) => $.exerciseSteps.stepLabel, {
                  number: index + 1,
                }),
              },
            ]
          : [],
      ),
    onReorder: ({ keys, target }) => {
      const from = fields.findIndex((step) => keys.has(step.id));
      const targetIndex = fields.findIndex((step) => step.id === target.key);
      if (from < 0 || targetIndex < 0) return;
      move(
        from,
        stepDropIndex(from, targetIndex, target.dropPosition, fields.length),
      );
    },
    renderDropIndicator: (target) => (
      <DropIndicator
        target={target}
        className={({ isDropTarget }) =>
          cn("-my-px h-0.5 rounded-full", isDropTarget && "bg-accent")
        }
      />
    ),
  });

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-4"
    >
      <h3 id={headingId} className="text-sm font-medium tracking-tight">
        {t(($) => $.exerciseSteps.title)}
      </h3>
      {fields.length > 0 ? (
        <GridList
          aria-labelledby={headingId}
          dragAndDropHooks={dragAndDropHooks}
          className="-my-1.5 flex flex-col"
        >
          {fields.map((step, index) => (
            <ExerciseStepRow
              key={step.fieldKey}
              control={control}
              stepId={step.id}
              index={index}
              count={fields.length}
              isDisabled={isDisabled}
              pendingFocus={pendingFocus}
              onAdd={add}
              onMove={(to) => move(index, to)}
              onRemove={() => removeAt(index)}
            />
          ))}
        </GridList>
      ) : (
        <p className="text-sm leading-6">{t(($) => $.exerciseSteps.hint)}</p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        ref={addRef}
        className="self-start"
        isDisabled={isDisabled || fields.length >= MAX_STEPS}
        onPress={add}
      >
        <Plus className="size-4" aria-hidden="true" />
        {t(($) => $.exerciseSteps.add)}
      </Button>
      {listError && (
        <Description role="alert" className="text-danger-soft-foreground">
          {translateMessage(t, listError)}
        </Description>
      )}
      {fields.length >= MAX_STEPS && (
        <Alert status="accent">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t(($) => $.exerciseSteps.limitTitle)}</Alert.Title>
            <Alert.Description>
              {t(($) => $.exerciseSteps.limitDescription)}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
    </section>
  );
}
