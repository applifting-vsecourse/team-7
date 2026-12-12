import { Calendar, DateField, DatePicker, FieldError } from "@heroui/react";
import { parseDate } from "@internationalized/date";
import { format } from "date-fns";
import type { FieldError as DateError } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

type Props = {
  until?: string;
  validStart: Date | null;
  isDisabled: boolean;
  error?: DateError;
  onChange: (until?: string) => void;
  onBlur: () => void;
  inputRef: (node: { focus: () => void } | null) => void;
};

export function RepeatEndDateField({
  until,
  validStart,
  isDisabled,
  error,
  onChange,
  onBlur,
  inputRef,
}: Props) {
  const { t } = useTranslation();
  return (
    <DatePicker
      ref={(node) =>
        inputRef(
          node
            ? {
                focus: () =>
                  node
                    .querySelector<HTMLElement>('[role="spinbutton"]')
                    ?.focus(),
              }
            : null,
        )
      }
      className="w-full sm:max-w-70"
      aria-label={t(($) => $.recurrence.endDate)}
      isDisabled={isDisabled}
      isInvalid={error !== undefined}
      value={until ? parseDate(until) : null}
      onChange={(until) => onChange(until?.toString())}
      onBlur={onBlur}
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
              {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
            </Calendar.GridHeader>
            <Calendar.GridBody>
              {(date) => <Calendar.Cell date={date} />}
            </Calendar.GridBody>
          </Calendar.Grid>
          <Calendar.YearPickerGrid>
            <Calendar.YearPickerGridBody>
              {({ year }) => <Calendar.YearPickerCell year={year} />}
            </Calendar.YearPickerGridBody>
          </Calendar.YearPickerGrid>
        </Calendar>
      </DatePicker.Popover>
      <FieldError className="text-danger-soft-foreground">
        {error && translateMessage(t, error.message!)}
      </FieldError>
    </DatePicker>
  );
}
