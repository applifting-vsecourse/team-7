import {
  FieldError,
  Label,
  NumberField,
  Radio,
  RadioGroup,
} from "@heroui/react";
import { addDays, format } from "date-fns";
import type { FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import type { RepeatRule } from "@/features/events/schemas/scheduleSchema";

import { RepeatEndDateField } from "./RepeatEndDateField";

type Props = {
  repeat: RepeatRule;
  errors?: FieldErrors<RepeatRule>;
  validStart: Date | null;
  isDisabled: boolean;
  onChange: (rule: RepeatRule) => void;
  onBlur: () => void;
  inputRef: (node: { focus: () => void } | null) => void;
};

export function RepeatEndFields({
  repeat,
  errors,
  validStart,
  isDisabled,
  onChange,
  onBlur,
  inputRef,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      <RadioGroup
        className="flex-col gap-2"
        orientation="horizontal"
        isDisabled={isDisabled}
        value={repeat.endType}
        onChange={(value) =>
          onChange({
            ...repeat,
            endType: value as RepeatRule["endType"],
            ...(value === "date" && !repeat.until
              ? {
                  until: format(
                    addDays(validStart ?? new Date(), 27),
                    "yyyy-MM-dd",
                  ),
                }
              : {}),
          })
        }
      >
        <Label>{t(($) => $.recurrence.end)}</Label>
        <div className="flex flex-wrap gap-6">
          {(["date", "weeks"] as const).map((value) => (
            <Radio key={value} value={value}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {value === "date"
                  ? t(($) => $.recurrence.endDate)
                  : t(($) => $.recurrence.weeks)}
              </Radio.Content>
            </Radio>
          ))}
        </div>
      </RadioGroup>
      {repeat.endType === "weeks" ? (
        <NumberField
          className="w-full sm:max-w-70"
          aria-label={t(($) => $.recurrence.weeks)}
          isDisabled={isDisabled}
          isInvalid={!!errors?.weeks}
          minValue={1}
          value={repeat.weeks}
          onChange={(weeks) => onChange({ ...repeat, weeks })}
          onBlur={onBlur}
        >
          <NumberField.Group>
            <NumberField.DecrementButton />
            <NumberField.Input ref={inputRef} />
            <NumberField.IncrementButton />
          </NumberField.Group>
          <FieldError className="text-danger-soft-foreground">
            {errors?.weeks && translateMessage(t, errors.weeks.message!)}
          </FieldError>
        </NumberField>
      ) : (
        <RepeatEndDateField
          until={repeat.until}
          validStart={validStart}
          isDisabled={isDisabled}
          error={errors?.until}
          onChange={(until) => onChange({ ...repeat, until })}
          onBlur={onBlur}
          inputRef={inputRef}
        />
      )}
    </div>
  );
}
