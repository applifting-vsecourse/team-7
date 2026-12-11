import { Check } from "@gravity-ui/icons";
import { ToggleButton } from "@heroui/react";
import type { FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import type { RepeatRule } from "@/features/events/schemas/scheduleSchema";

type Props = {
  days: number[];
  isDisabled: boolean;
  error?: FieldErrors<RepeatRule>["days"];
  onChange: (days: number[]) => void;
};

const weekdays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export function RepeatWeekdays({ days, isDisabled, error, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={t(($) => $.recurrence.days)}
        className="flex flex-wrap gap-1"
      >
        {weekdays.map((day, offset) => {
          const value = offset + 1;
          const selected = days.includes(value);
          return (
            <ToggleButton
              key={day}
              size="sm"
              isDisabled={isDisabled}
              isSelected={selected}
              onChange={(on) =>
                onChange(
                  on
                    ? [...days, value].sort((a, b) => a - b)
                    : days.filter((day) => day !== value),
                )
              }
            >
              {selected && <Check className="size-4" aria-hidden="true" />}
              {t(($) => $.recurrence.weekdays[day])}
            </ToggleButton>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger-soft-foreground">
          {translateMessage(t, error.message!)}
        </p>
      )}
    </div>
  );
}
