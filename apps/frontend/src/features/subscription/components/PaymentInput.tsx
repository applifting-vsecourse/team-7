import { FieldError, Input, Label, TextField } from "@heroui/react";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import {
  formatCardInput,
  type PaymentFields,
} from "@/features/subscription/lib/payment";

function preserveCardCaret(input: HTMLInputElement) {
  const { value, selectionStart } = input;
  if (selectionStart === null || selectionStart === value.length) return;
  const formatted = formatCardInput("number", value);
  if (formatted === value) return;

  // Restore the position after the same digits once React applies the spaces.
  const caret = formatCardInput(
    "number",
    value.slice(0, selectionStart),
  ).length;
  queueMicrotask(() => {
    if (input.value === formatted) input.setSelectionRange(caret, caret);
  });
}

type Props = {
  control: Control<PaymentFields>;
  name: Exclude<keyof PaymentFields, "consent">;
  label: string;
  placeholder?: string;
};
export function PaymentInput({ control, name, label, placeholder }: Props) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({
        field: { ref, onChange, disabled, ...field },
        fieldState: { error },
      }) => (
        <TextField
          {...field}
          fullWidth
          className="min-w-0"
          isReadOnly={name === "email"}
          isDisabled={disabled}
          isInvalid={!!error}
          onChange={(value) => onChange(formatCardInput(name, value))}
          type={
            name === "cvc" ? "password" : name === "email" ? "email" : "text"
          }
          autoComplete="off"
        >
          <Label>{label}</Label>
          <Input
            ref={ref}
            onInput={(event) => {
              if (name === "number") preserveCardCaret(event.currentTarget);
            }}
            variant="secondary"
            inputMode={
              name === "email" ? "email" : name === "name" ? "text" : "numeric"
            }
            placeholder={placeholder}
          />
          <FieldError>
            {error && translateMessage(t, error.message ?? "")}
          </FieldError>
        </TextField>
      )}
    />
  );
}
