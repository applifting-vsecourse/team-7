import { useId, useRef } from "react";
import type { LibraryItemValues } from "../schemas/libraryItemSchema";
import { Plus } from "@gravity-ui/icons";
import { Alert, Button } from "@heroui/react";
import { DropIndicator, GridList, useDragAndDrop } from "react-aria-components";
import { type Control, useFieldArray } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { MAX_STEPS } from "@/lib/exerciseSteps";
import { cn } from "@/lib/utils";

import { stepDropIndex } from "../lib/stepOrder";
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
  const { fields, append, move, remove } = useFieldArray({
    control,
    name: "steps",
    keyName: "fieldKey",
  });
  const add = () => {
    if (isDisabled || fields.length >= MAX_STEPS) return;
    const id = crypto.randomUUID();
    pendingFocus.current = id;
    append({ id, text: "" }, { shouldFocus: false });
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
              onRemove={() => remove(index)}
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
        className="self-start"
        isDisabled={isDisabled || fields.length >= MAX_STEPS}
        onPress={add}
      >
        <Plus className="size-4" aria-hidden="true" />
        {t(($) => $.exerciseSteps.add)}
      </Button>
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
