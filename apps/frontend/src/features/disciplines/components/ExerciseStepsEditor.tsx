import { useId, useRef } from "react";
import type { LibraryItemValues } from "../schemas/libraryItemSchema";
import {
  ArrowDown,
  ArrowUp,
  EllipsisVertical,
  Grip,
  Plus,
  TrashBin,
} from "@gravity-ui/icons";
import {
  Alert,
  Button,
  Dropdown,
  FieldError,
  Label,
  TextArea,
  TextField,
} from "@heroui/react";
import {
  DropIndicator,
  GridList,
  GridListItem,
  useDragAndDrop,
} from "react-aria-components";
import { Controller, type Control, useFieldArray } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import { MAX_STEPS } from "../schemas/exerciseStepsSchema";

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
      const insertion = targetIndex + (target.dropPosition === "after" ? 1 : 0);
      const to = insertion - (from < insertion ? 1 : 0);
      move(from, Math.min(fields.length - 1, Math.max(0, to)));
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
            <GridListItem
              key={step.fieldKey}
              id={step.id}
              textValue={t(($) => $.exerciseSteps.stepLabel, {
                number: index + 1,
              })}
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
                isDisabled={isDisabled || fields.length < 2}
                className="h-9 w-4 min-w-4 cursor-grab touch-none"
                aria-label={t(($) => $.exerciseSteps.drag, {
                  number: index + 1,
                })}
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
                    <Label className="sr-only">
                      {t(($) => $.exerciseSteps.stepLabel, {
                        number: index + 1,
                      })}
                    </Label>
                    <TextArea
                      ref={(element) => {
                        ref(element);
                        // GridList mounts new inputs after its collection pass,
                        // after useFieldArray has already tried to focus them.
                        if (element && pendingFocus.current === step.id) {
                          queueMicrotask(() => {
                            if (
                              element.isConnected &&
                              pendingFocus.current === step.id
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
                          add();
                        }
                      }}
                    />
                    <FieldError className="text-danger-soft-foreground">
                      {fieldState.error &&
                        t(($) => $.exerciseSteps.tooLong, {
                          count: (field.value ?? "").trim().length,
                        })}
                    </FieldError>
                  </TextField>
                )}
              />
              <Dropdown>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  isIconOnly
                  isDisabled={isDisabled}
                  aria-label={t(($) => $.exerciseSteps.menu, {
                    number: index + 1,
                  })}
                >
                  <EllipsisVertical className="size-4" aria-hidden="true" />
                </Button>
                <Dropdown.Popover placement="bottom end">
                  <Dropdown.Menu
                    disabledKeys={[
                      ...(index === 0 ? ["up"] : []),
                      ...(index === fields.length - 1 ? ["down"] : []),
                    ]}
                    onAction={(key) => {
                      if (key === "delete") {
                        remove(index);
                      } else if (key === "up" && index > 0) {
                        move(index, index - 1);
                      } else if (key === "down" && index < fields.length - 1) {
                        move(index, index + 1);
                      }
                    }}
                  >
                    <Dropdown.Item
                      id="up"
                      textValue={t(($) => $.exerciseSteps.moveUp)}
                    >
                      <ArrowUp className="size-4" aria-hidden="true" />
                      <Label>{t(($) => $.exerciseSteps.moveUp)}</Label>
                    </Dropdown.Item>
                    <Dropdown.Item
                      id="down"
                      textValue={t(($) => $.exerciseSteps.moveDown)}
                    >
                      <ArrowDown className="size-4" aria-hidden="true" />
                      <Label>{t(($) => $.exerciseSteps.moveDown)}</Label>
                    </Dropdown.Item>
                    <Dropdown.Item
                      id="delete"
                      variant="danger"
                      textValue={t(($) => $.exerciseSteps.delete)}
                    >
                      <TrashBin className="size-4" aria-hidden="true" />
                      <Label>{t(($) => $.exerciseSteps.delete)}</Label>
                    </Dropdown.Item>
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown>
            </GridListItem>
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
