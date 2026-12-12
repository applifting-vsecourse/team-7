import type { RefObject } from "react";
import { Grip } from "@gravity-ui/icons";
import { Button, FieldError, Label, TextArea, TextField } from "@heroui/react";
import { GridListItem } from "react-aria-components";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import type { LibraryItemValues } from "@/entities/discipline/schemas/libraryItemSchema";
import { cn } from "@/lib/utils";

import { ExerciseStepMenu } from "./ExerciseStepMenu";

/** One editable step: drag handle, number, text and its menu. */
export function ExerciseStepRow({
  control,
  stepId,
  index,
  count,
  isDisabled,
  pendingFocus,
  onAdd,
  onMove,
  onRemove,
}: {
  control: Control<LibraryItemValues>;
  stepId: string;
  index: number;
  count: number;
  isDisabled: boolean;
  /** ID of a just-added step whose input should take focus once mounted. */
  pendingFocus: RefObject<string | null>;
  onAdd: () => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const label = t(($) => $.exerciseSteps.stepLabel, { number: index + 1 });

  return (
    <GridListItem
      id={stepId}
      textValue={label}
      className={({ isDragging, isFocusVisible }) =>
        cn(
          "flex items-start gap-2 rounded-xl py-1.5 outline-none",
          isDragging && "opacity-50",
          isFocusVisible && "focus-ring",
        )
      }
    >
      <Button
        slot="drag"
        type="button"
        variant="ghost"
        size="sm"
        isIconOnly
        isDisabled={isDisabled || count < 2}
        className="h-9 w-4 min-w-4 cursor-grab touch-none"
        aria-label={t(($) => $.exerciseSteps.drag, { number: index + 1 })}
      >
        <Grip className="size-4 text-muted" aria-hidden="true" />
      </Button>
      <span className="flex h-9 w-6 shrink-0 items-center justify-end text-sm">
        {index + 1}.
      </span>
      <Controller
        control={control}
        name={`steps.${index}.text`}
        render={({ field: { ref, ...field }, fieldState }) => (
          <TextField
            {...field}
            isDisabled={isDisabled}
            isInvalid={fieldState.invalid}
            className="min-w-0 flex-1"
          >
            <Label className="sr-only">{label}</Label>
            <TextArea
              ref={(element) => {
                ref(element);
                // GridList mounts new inputs after its collection pass,
                // after useFieldArray has already tried to focus them.
                if (element && pendingFocus.current === stepId) {
                  queueMicrotask(() => {
                    if (
                      element.isConnected &&
                      pendingFocus.current === stepId
                    ) {
                      element.focus();
                      pendingFocus.current = null;
                    }
                  });
                }
              }}
              rows={1}
              className="field-sizing-content min-h-9 resize-none"
              placeholder={t(($) => $.exerciseSteps.placeholder)}
              onKeyDown={(event) => {
                // Text editing stays in the field; the grid owns keys
                // only while its drag handle or row is focused.
                if (event.key !== "Escape") event.stopPropagation();
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                  onAdd();
                }
              }}
            />
            <FieldError>
              {fieldState.error &&
                t(($) => $.exerciseSteps.tooLong, {
                  count: (field.value ?? "").trim().length,
                })}
            </FieldError>
          </TextField>
        )}
      />
      <ExerciseStepMenu
        index={index}
        count={count}
        isDisabled={isDisabled}
        onMove={onMove}
        onRemove={onRemove}
      />
    </GridListItem>
  );
}
