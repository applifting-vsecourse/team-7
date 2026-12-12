import { FieldError, Label, TextArea, TextField } from "@heroui/react";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import type { EventResultValues } from "@/features/events/schemas/eventResultSchema";

type Props = { control: Control<EventResultValues>; busy: boolean };

export function EventResultNote({ control, busy }: Props) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name="note"
      render={({ field, fieldState }) => (
        <TextField
          isDisabled={busy}
          isInvalid={fieldState.invalid}
          name={field.name}
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
        >
          <Label>{t(($) => $.training.note)}</Label>
          <TextArea
            ref={field.ref}
            rows={4}
            placeholder={t(($) => $.training.notePlaceholder)}
          />
          <FieldError>
            {fieldState.error && translateMessage(t, fieldState.error.message!)}
          </FieldError>
        </TextField>
      )}
    />
  );
}
