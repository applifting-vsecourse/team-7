import { type ReactNode, useEffect, useState } from "react";
import {
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  TextArea,
  TextField,
} from "@heroui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";
import { cn } from "@/lib/utils";

import {
  libraryItemSchema,
  type LibraryItemValues,
} from "../schemas/libraryItemSchema";
import { DeleteDialog } from "./DeleteDialog";
import { ExerciseStepsEditor } from "./ExerciseStepsEditor";

const NO_CATEGORY = "none";

export type LibraryItemLabels = {
  name: string;
  namePlaceholder: string;
  text: string;
  textPlaceholder: string;
};

type LibraryItemDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  // Sentence under the title, e.g. what happens after saving.
  description?: string;
  // "Discipline: Agility" line that says where the item is being added.
  context?: ReactNode;
  // Extra content under the fields, e.g. an informational alert.
  notice?: ReactNode;
  labels: LibraryItemLabels;
  /** Exercises only: the optional step editor under the description. */
  withSteps?: boolean;
  /** Disciplines: the catalog categories for the optional category field. */
  categories?: { key: string; name: string }[];
  submitLabel: string;
  defaultValues?: LibraryItemValues;
  isPending: boolean;
  onSubmit: (values: LibraryItemValues) => Promise<void>;
};

/**
 * Create/edit dialog shared by disciplines, goals and exercises. Closing it
 * with unsaved input (Escape, backdrop, close button, Cancel) asks first, so
 * a stray Escape in a long step list doesn't throw the draft away.
 */
export function LibraryItemDialog({
  isOpen,
  onOpenChange,
  title,
  isPending,
  ...formProps
}: LibraryItemDialogProps) {
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const requestClose = () => {
    if (isDirty) setConfirmDiscard(true);
    else onOpenChange(false);
  };

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (isPending) return;
        if (open) onOpenChange(true);
        else requestClose();
      }}
      isDismissable={!isPending}
      isKeyboardDismissDisabled={isPending}
    >
      <Modal.Container
        scroll="outside"
        size={formProps.withSteps ? "lg" : undefined}
      >
        <Modal.Dialog
          className={cn("bg-background", formProps.withSteps && "sm:max-w-160")}
        >
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {title}
            </Modal.Heading>
          </Modal.Header>
          {isOpen ? (
            <LibraryItemForm
              {...formProps}
              isPending={isPending}
              onCancel={requestClose}
              onDirtyChange={setIsDirty}
            />
          ) : null}
          <DeleteDialog
            isOpen={confirmDiscard}
            onOpenChange={setConfirmDiscard}
            title={t(($) => $.disciplines.discardDialog.title)}
            body={t(($) => $.disciplines.discardDialog.body)}
            affectedDogCount={0}
            confirmLabel={t(($) => $.disciplines.discardDialog.confirm)}
            cancelLabel={t(($) => $.disciplines.discardDialog.keepEditing)}
            isPending={false}
            isError={false}
            onConfirm={() => {
              setConfirmDiscard(false);
              onOpenChange(false);
            }}
          />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function LibraryItemForm({
  description,
  context,
  notice,
  labels,
  categories,
  withSteps,
  submitLabel,
  defaultValues = { name: "", text: "" },
  isPending,
  onSubmit,
  onCancel,
  onDirtyChange,
}: Omit<LibraryItemDialogProps, "isOpen" | "onOpenChange" | "title"> & {
  onCancel: () => void;
  onDirtyChange: (isDirty: boolean) => void;
}) {
  const { t } = useTranslation();
  const form = useForm<LibraryItemValues>({
    resolver: zodResolver(libraryItemSchema),
    defaultValues: {
      ...defaultValues,
      ...(withSteps ? { steps: defaultValues.steps ?? [] } : {}),
    },
  });
  const { isDirty } = form.formState;
  // The dialog decides whether closing needs a confirmation; the form
  // unmounts on close, which resets the flag for the next opening.
  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);
  const isSubmitting = isPending || form.formState.isSubmitting;
  const errorMessage = (message: string | undefined) =>
    message ? translateMessage(t, message) : undefined;

  return (
    <Form
      validationBehavior="aria"
      onSubmit={form.handleSubmit(async (values) => {
        if (isSubmitting) return;
        try {
          await onSubmit(values);
        } catch {
          form.setError("root", {
            message: t(($) => $.disciplines.saveError),
          });
        }
      })}
    >
      <Modal.Body className="flex flex-col gap-5">
        {description ? (
          <p className="text-sm leading-6">{description}</p>
        ) : null}
        {context}
        <Controller
          control={form.control}
          name="name"
          render={({ field: { ref, ...field }, fieldState }) => (
            <TextField
              {...field}
              isRequired
              isDisabled={isSubmitting}
              isInvalid={fieldState.invalid}
              fullWidth
            >
              <Label>{labels.name}</Label>
              <Input
                ref={ref}
                autoComplete="off"
                placeholder={labels.namePlaceholder}
              />
              <FieldError className="text-danger-soft-foreground">
                {errorMessage(fieldState.error?.message)}
              </FieldError>
            </TextField>
          )}
        />
        <Controller
          control={form.control}
          name="text"
          render={({ field: { ref, ...field }, fieldState }) => (
            <TextField
              {...field}
              isDisabled={isSubmitting}
              isInvalid={fieldState.invalid}
              fullWidth
            >
              <Label>{labels.text}</Label>
              <TextArea
                ref={ref}
                rows={4}
                placeholder={labels.textPlaceholder}
              />
              <FieldError className="text-danger-soft-foreground">
                {errorMessage(fieldState.error?.message)}
              </FieldError>
            </TextField>
          )}
        />
        {categories ? (
          <Controller
            control={form.control}
            name="category"
            render={({ field }) => (
              <Select
                isDisabled={isSubmitting}
                name={field.name}
                value={field.value || NO_CATEGORY}
                onChange={(value) =>
                  field.onChange(value === NO_CATEGORY ? "" : String(value))
                }
                onBlur={field.onBlur}
              >
                <Label>{t(($) => $.disciplines.disciplineForm.category)}</Label>
                <Select.Trigger ref={field.ref}>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {[
                      {
                        key: NO_CATEGORY,
                        name: t(($) => $.disciplines.disciplineForm.noCategory),
                      },
                      ...categories,
                    ].map((category) => (
                      <ListBox.Item
                        key={category.key}
                        id={category.key}
                        textValue={category.name}
                      >
                        {category.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            )}
          />
        ) : null}
        {withSteps && (
          <ExerciseStepsEditor
            control={form.control}
            isDisabled={isSubmitting}
          />
        )}
        {notice}
        {form.formState.errors.root ? (
          <Description role="alert" className="text-danger-soft-foreground">
            {form.formState.errors.root.message}
          </Description>
        ) : null}
      </Modal.Body>
      <Modal.Footer className="flex-wrap">
        <Button
          variant="secondary"
          isDisabled={isSubmitting}
          onPress={onCancel}
          className="flex-auto sm:flex-none"
        >
          {t(($) => $.disciplines.cancel)}
        </Button>
        <Button
          type="submit"
          isPending={isSubmitting}
          isDisabled={isSubmitting}
          className="flex-auto sm:flex-none"
        >
          {submitLabel}
        </Button>
      </Modal.Footer>
    </Form>
  );
}
