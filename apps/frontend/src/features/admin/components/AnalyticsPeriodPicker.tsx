import {
  DateField,
  DateRangePicker,
  FieldError,
  Label,
  RangeCalendar,
} from "@heroui/react";
import { getLocalTimeZone, parseDate, today } from "@internationalized/date";
import { useTranslation } from "react-i18next";

import {
  type DateRange,
  MAX_PERIOD_DAYS,
  rangeTooLong,
} from "@/features/admin/lib/analyticsPeriod";

export function AnalyticsPeriodPicker({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const { t } = useTranslation();
  return (
    <DateRangePicker
      className="w-full max-w-sm"
      value={value}
      maxValue={today(getLocalTimeZone())}
      isInvalid={rangeTooLong(value)}
      validationBehavior="aria"
      onChange={(range) => {
        if (!range) return;
        onChange({
          start: parseDate(range.start.toString()),
          end: parseDate(range.end.toString()),
        });
      }}
    >
      <Label>{t(($) => $.analytics.period)}</Label>
      <DateField.Group fullWidth>
        <DateField.Input slot="start">
          {(segment) => <DateField.Segment segment={segment} />}
        </DateField.Input>
        <DateRangePicker.RangeSeparator />
        <DateField.Input slot="end">
          {(segment) => <DateField.Segment segment={segment} />}
        </DateField.Input>
        <DateField.Suffix>
          <DateRangePicker.Trigger>
            <DateRangePicker.TriggerIndicator />
          </DateRangePicker.Trigger>
        </DateField.Suffix>
      </DateField.Group>
      <FieldError>
        {t(($) => $.analytics.periodTooLong, { days: MAX_PERIOD_DAYS })}
      </FieldError>
      <DateRangePicker.Popover>
        <RangeCalendar aria-label={t(($) => $.analytics.period)}>
          <RangeCalendar.Header>
            <RangeCalendar.YearPickerTrigger>
              <RangeCalendar.YearPickerTriggerHeading />
              <RangeCalendar.YearPickerTriggerIndicator />
            </RangeCalendar.YearPickerTrigger>
            <RangeCalendar.NavButton slot="previous" />
            <RangeCalendar.NavButton slot="next" />
          </RangeCalendar.Header>
          <RangeCalendar.Grid>
            <RangeCalendar.GridHeader>
              {(day) => (
                <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>
              )}
            </RangeCalendar.GridHeader>
            <RangeCalendar.GridBody>
              {(date) => <RangeCalendar.Cell date={date} />}
            </RangeCalendar.GridBody>
          </RangeCalendar.Grid>
          <RangeCalendar.YearPickerGrid>
            <RangeCalendar.YearPickerGridBody>
              {({ year }) => <RangeCalendar.YearPickerCell year={year} />}
            </RangeCalendar.YearPickerGridBody>
          </RangeCalendar.YearPickerGrid>
        </RangeCalendar>
      </DateRangePicker.Popover>
    </DateRangePicker>
  );
}
