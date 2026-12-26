import { FieldError, Input, Label, TextField } from "@heroui/react";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import {
  formatCardInput,
  type PaymentFields,
} from "@/features/subscription/lib/payment";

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
