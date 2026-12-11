import { ArrowsRotateRight, Clock } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

type Props = {
  date?: string;
  time: string;
  durationMinutes: number;
  isUpcoming: boolean;
  repeating: boolean;
};

export function EventTiming({
  date,
  time,
  durationMinutes,
  isUpcoming,
  repeating,
}: Props) {
  const { t, i18n } = useTranslation();
  return (
    <p
      className={cn(
        "flex items-center gap-1 text-xs leading-5",
        isUpcoming ? "text-accent-soft-foreground" : "text-muted",
      )}
    >
      <Clock className="size-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0">
        {t(($) => $.events.timeAndDuration, {
          time: date
            ? t(($) => $.events.dateAndTime, {
                date: new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
                  day: "numeric",
                  month: "numeric",
                }).format(new Date(`${date}T12:00:00`)),
                time,
              })
            : time,
          duration: new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs").format(
            durationMinutes,
          ),
        })}
      </span>
      {repeating && (
        <ArrowsRotateRight
          className="size-3 shrink-0"
          role="img"
          aria-label={t(($) => $.recurrence.repeating)}
        />
      )}
    </p>
  );
}
