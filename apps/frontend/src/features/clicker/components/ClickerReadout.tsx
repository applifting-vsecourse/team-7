import { Stopwatch } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import {
  formatTimer,
  type Measurement,
} from "@/features/clicker/atoms/clickerAtom";

export function ClickerReadout({ result }: { result: Measurement }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <div className="flex flex-col gap-1 text-center">
        <p className="flex items-center justify-center gap-1.5 text-sm leading-6 text-muted">
          <Stopwatch className="size-4 text-foreground" aria-hidden="true" />
          {t(($) => $.clicker.time)}
        </p>
        <p className="text-clicker-timer font-semibold tabular-nums">
          {formatTimer(result.elapsedSeconds)}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center" aria-live="polite">
        {[
          [t(($) => $.clicker.successful), result.successfulAttempts],
          [t(($) => $.clicker.attempts), result.totalAttempts],
          [
            t(($) => $.clicker.rate),
            result.totalAttempts
              ? new Intl.NumberFormat(i18n.resolvedLanguage, {
                  style: "percent",
                  maximumFractionDigits: 0,
                }).format(result.successfulAttempts / result.totalAttempts)
              : t(($) => $.clicker.noRate),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dd className="text-3xl leading-9 font-semibold tabular-nums">
              {value}
            </dd>
            <dt className="text-sm leading-6 text-muted">{label}</dt>
          </div>
        ))}
      </dl>
    </>
  );
}
