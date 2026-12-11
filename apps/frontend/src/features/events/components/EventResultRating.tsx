import type { CSSProperties } from "react";
import { Star, StarFill } from "@gravity-ui/icons";
import { FieldError, Label, Radio, RadioGroup } from "@heroui/react";
import { Controller, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import type { EventResultValues } from "@/features/events/schemas/eventResultSchema";

type Props = {
  control: Control<EventResultValues>;
  busy: boolean;
  fillFrom: number;
};

export function EventResultRating({ control, busy, fillFrom }: Props) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name="rating"
      render={({ field, fieldState }) => (
        <RadioGroup
          isRequired
          isDisabled={busy}
          isInvalid={fieldState.invalid}
          name={field.name}
          value={String(field.value)}
          onChange={(value) => field.onChange(Number(value))}
          onBlur={field.onBlur}
          orientation="horizontal"
          // Label above the stars, as in Figma; the horizontal
          // orientation still drives arrow-key navigation.
          className="flex-col gap-2"
        >
          <Label>{t(($) => $.training.rating)}</Label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((value) => {
              const Icon = value <= field.value ? StarFill : Star;
              return (
                <Radio
                  key={value}
                  value={String(value)}
                  aria-label={t(($) => $.training.star, {
                    count: value,
                  })}
                >
                  <Radio.Content>
                    <Radio.Control className="sr-only">
                      <Radio.Indicator />
                    </Radio.Control>
                    {/* Switching Star ↔ StarFill remounts the
                      icon, so only stars that just changed
                      animate: filled ones pop left to right,
                      emptied ones deflate right to left. */}
                    <Icon
                      className={
                        value <= field.value
                          ? "size-6 animate-pop text-warning stagger-delay"
                          : value <= fillFrom
                            ? "size-6 animate-unpop text-muted stagger-delay"
                            : "size-6 text-muted"
                      }
                      style={
                        {
                          "--i":
                            value <= field.value
                              ? Math.max(0, value - fillFrom - 1)
                              : fillFrom - value,
                        } as CSSProperties
                      }
                      aria-hidden="true"
                    />
                  </Radio.Content>
                </Radio>
              );
            })}
          </div>
          <FieldError>
            {fieldState.error && translateMessage(t, fieldState.error.message!)}
          </FieldError>
        </RadioGroup>
      )}
    />
  );
}
