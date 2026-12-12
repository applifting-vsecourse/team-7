import { Alert, Switch } from "@heroui/react";
import { format, parseISO } from "date-fns";
import { cs, enUS } from "date-fns/locale";
import {
  Controller,
  useWatch,
  type Control,
  type FieldErrors,
} from "react-hook-form";
import { useTranslation } from "react-i18next";

import { recurrenceDates } from "@/features/events/lib/recurrence";
import type {
  RepeatRule,
  ScheduleValues,
} from "@/features/events/schemas/scheduleSchema";

import { RepeatEndFields } from "./RepeatEndFields";
import { RepeatWeekdays } from "./RepeatWeekdays";
export function RepeatFields({
  control,
  index,
  isDisabled,
  summary,
  firstOccurrence = false,
}: {
  control: Control<ScheduleValues>;
  index: number;
  isDisabled: boolean;
  summary?: string;
  firstOccurrence?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const item = useWatch({ control, name: `exercises.${index}` });
  const dates = item ? recurrenceDates(item) : [];
  const last = dates.at(-1);
  const parsedStart = parseISO(item?.date ?? "");
  const validStart = Number.isNaN(parsedStart.getTime()) ? null : parsedStart;
  return (
    <Controller
      control={control}
      name={`exercises.${index}.repeat`}
      render={({ field, fieldState }) => {
        const repeat = field.value;
        const errors = fieldState.error as FieldErrors<RepeatRule> | undefined;
        return (
          <div className="flex min-w-0 flex-col gap-3">
            <Switch
              size="md"
              isDisabled={isDisabled}
              isSelected={!!repeat}
              onChange={(on) =>
                field.onChange(
                  on
                    ? {
                        days: [(validStart ?? new Date()).getDay() || 7],
                        endType: "weeks",
                        weeks: 4,
                      }
                    : null,
                )
              }
            >
              <Switch.Content>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                {t(($) => $.recurrence.repeat)}
              </Switch.Content>
            </Switch>
            {repeat && (
              <div className="flex flex-col gap-6">
                <RepeatWeekdays
                  days={repeat.days}
                  isDisabled={isDisabled}
                  error={errors?.days}
                  onChange={(days) => field.onChange({ ...repeat, days })}
                />
                <RepeatEndFields
                  repeat={repeat}
                  errors={errors}
                  validStart={validStart}
                  isDisabled={isDisabled}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  inputRef={field.ref}
                />
                {last && (
                  <Alert status="accent">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>
                        {summary ??
                          t(($) => $.recurrence.summary, {
                            count: dates.length,
                            last: format(parseISO(last), "EEE d. M.", {
                              locale: i18n.language.startsWith("cs")
                                ? cs
                                : enUS,
                            }),
                          })}
                      </Alert.Title>
                      {firstOccurrence && (
                        <Alert.Description>
                          {t(($) => $.recurrence.firstOccurrence)}
                        </Alert.Description>
                      )}
                    </Alert.Content>
                  </Alert>
                )}
              </div>
            )}
          </div>
        );
      }}
    />
  );
}
