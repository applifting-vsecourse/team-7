import type { ScheduleValues, RepeatRule } from "../schemas/scheduleSchema";
import { Check } from "@gravity-ui/icons";
import {
  Alert,
  Calendar,
  DateField,
  DatePicker,
  FieldError,
  Label,
  NumberField,
  Radio,
  RadioGroup,
  Switch,
  ToggleButton,
} from "@heroui/react";
import { parseDate } from "@internationalized/date";
import { addDays, format, parseISO } from "date-fns";
import { cs, enUS } from "date-fns/locale";
import {
  Controller,
  useWatch,
  type Control,
  type FieldErrors,
} from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import { recurrenceDates } from "../lib/recurrence";

const weekdays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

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
                <div className="flex flex-col gap-2">
                  <div
                    role="group"
                    aria-label={t(($) => $.recurrence.days)}
                    className="flex flex-wrap gap-1"
                  >
                    {weekdays.map((day, offset) => (
                      <ToggleButton
                        key={day}
                        size="sm"
                        isDisabled={isDisabled}
                        isSelected={repeat.days.includes(offset + 1)}
                        onChange={(on) =>
                          field.onChange({
                            ...repeat,
                            days: on
                              ? [...repeat.days, offset + 1].sort(
                                  (a, b) => a - b,
                                )
                              : repeat.days.filter(
                                  (value) => value !== offset + 1,
                                ),
                          })
                        }
                      >
                        {repeat.days.includes(offset + 1) && (
                          <Check className="size-4" aria-hidden="true" />
                        )}
                        {t(($) => $.recurrence.weekdays[day])}
                      </ToggleButton>
                    ))}
                  </div>
                  {errors?.days && (
                    <p
                      role="alert"
                      className="text-sm text-danger-soft-foreground"
                    >
                      {translateMessage(t, errors.days.message!)}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <RadioGroup
                    className="flex-col gap-2"
                    orientation="horizontal"
                    isDisabled={isDisabled}
                    value={repeat.endType}
                    onChange={(value) =>
                      field.onChange({
                        ...repeat,
                        endType: value,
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
                      onChange={(weeks) => field.onChange({ ...repeat, weeks })}
                      onBlur={field.onBlur}
                    >
                      <NumberField.Group>
                        <NumberField.DecrementButton />
                        <NumberField.Input ref={field.ref} />
                        <NumberField.IncrementButton />
                      </NumberField.Group>
                      <FieldError className="text-danger-soft-foreground">
                        {errors?.weeks &&
                          translateMessage(t, errors.weeks.message!)}
                      </FieldError>
                    </NumberField>
                  ) : (
                    <DatePicker
                      ref={(node) =>
                        field.ref(
                          node
                            ? {
                                focus: () =>
                                  node
                                    .querySelector<HTMLElement>(
                                      '[role="spinbutton"]',
                                    )
                                    ?.focus(),
                              }
                            : null,
                        )
                      }
                      className="w-full sm:max-w-70"
                      aria-label={t(($) => $.recurrence.endDate)}
                      isDisabled={isDisabled}
                      isInvalid={!!errors?.until}
                      value={repeat.until ? parseDate(repeat.until) : null}
                      onChange={(until) =>
                        field.onChange({ ...repeat, until: until?.toString() })
                      }
                      onBlur={field.onBlur}
                      minValue={
                        validStart
                          ? parseDate(format(validStart, "yyyy-MM-dd")).add({
                              days: 1,
                            })
                          : undefined
                      }
                    >
                      <DateField.Group fullWidth>
                        <DateField.Input>
                          {(segment) => <DateField.Segment segment={segment} />}
                        </DateField.Input>
                        <DateField.Suffix>
                          <DatePicker.Trigger>
                            <DatePicker.TriggerIndicator />
                          </DatePicker.Trigger>
                        </DateField.Suffix>
                      </DateField.Group>
                      <DatePicker.Popover>
                        <Calendar aria-label={t(($) => $.recurrence.endDate)}>
                          <Calendar.Header>
                            <Calendar.YearPickerTrigger>
                              <Calendar.YearPickerTriggerHeading />
                              <Calendar.YearPickerTriggerIndicator />
                            </Calendar.YearPickerTrigger>
                            <Calendar.NavButton slot="previous" />
                            <Calendar.NavButton slot="next" />
                          </Calendar.Header>
                          <Calendar.Grid>
                            <Calendar.GridHeader>
                              {(day) => (
                                <Calendar.HeaderCell>{day}</Calendar.HeaderCell>
                              )}
                            </Calendar.GridHeader>
                            <Calendar.GridBody>
                              {(date) => <Calendar.Cell date={date} />}
                            </Calendar.GridBody>
                          </Calendar.Grid>
                          <Calendar.YearPickerGrid>
                            <Calendar.YearPickerGridBody>
                              {({ year }) => (
                                <Calendar.YearPickerCell year={year} />
                              )}
                            </Calendar.YearPickerGridBody>
                          </Calendar.YearPickerGrid>
                        </Calendar>
                      </DatePicker.Popover>
                      <FieldError className="text-danger-soft-foreground">
                        {errors?.until &&
                          translateMessage(t, errors.until.message!)}
                      </FieldError>
                    </DatePicker>
                  )}
                </div>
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
