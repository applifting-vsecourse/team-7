import { Button, Checkbox, FieldError, Popover } from "@heroui/react";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import type {
  PaymentFields,
  PaymentOrder,
} from "@/features/subscription/lib/payment";

export function PaymentConsent({
  control,
  order,
}: {
  control: Control<PaymentFields>;
  order: PaymentOrder;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <Controller
        name="consent"
        control={control}
        render={({ field, fieldState: { error } }) => (
          <Checkbox
            name={field.name}
            inputRef={field.ref}
            isSelected={field.value}
            isDisabled={field.disabled}
            onChange={field.onChange}
            onBlur={field.onBlur}
            isInvalid={!!error}
          >
            <Checkbox.Content className="items-start">
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <span className="flex flex-col text-sm leading-6">
                {t(($) => $.gateway.consent)}
                <span className="font-normal text-muted">
                  {t(($) => $.gateway.terms, {
                    rate:
                      order.period === "yearly"
                        ? t(($) => $.gateway.annualRate, order)
                        : t(($) => $.gateway.monthlyRate, order),
                  })}
                </span>
              </span>
            </Checkbox.Content>
            <FieldError>
              {error && translateMessage(t, error.message ?? "")}
            </FieldError>
          </Checkbox>
        )}
      />
      <div className="pl-7 text-sm leading-6 text-muted">
        {t(($) => $.gateway.agree)}{" "}
        <Popover>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto min-w-0 p-0 font-normal underline underline-offset-2"
          >
            {t(($) => $.gateway.conditions)}
          </Button>
          <Popover.Content className="max-w-72">
            <Popover.Dialog>
              <Popover.Heading>{t(($) => $.gateway.test)}</Popover.Heading>
              <p className="mt-2 text-sm">
                {t(($) => $.subscription.mockNotice)}{" "}
                {t(($) => $.limits.renewalTerms)}
              </p>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      </div>
    </div>
  );
}
