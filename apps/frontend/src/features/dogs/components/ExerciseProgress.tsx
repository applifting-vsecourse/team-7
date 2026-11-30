import { ArrowRight, ArrowUp } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";

import { displayRate } from "../lib/displayRate";

const whole = (rate: number) => Math.round(displayRate(rate) * 100);

/** US-010: where the dog started and where it is now, above the success chart. */
export function ExerciseProgress({
  start,
  now,
}: {
  start: number;
  now: number;
}) {
  const { t, i18n } = useTranslation();
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
  });
  const shown = useCountUp(whole(now));
  // Green only for an improvement; no change or a drop stays neutral.
  const delta = whole(now) - whole(start);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <p className="flex flex-col">
          <span className="text-sm leading-6 text-muted">
            {t(($) => $.exerciseDetail.progressStart)}
          </span>
          <span className="text-3xl leading-9 font-semibold tracking-tight tabular-nums">
            {percent.format(whole(start) / 100)}
          </span>
        </p>
        <ArrowRight className="mb-2 size-5 text-muted" aria-hidden="true" />
        <p className="flex flex-col">
          <span className="text-sm leading-6 text-muted">
            {t(($) => $.exerciseDetail.progressNow)}
          </span>
          <span className="text-5xl leading-none font-semibold tracking-tight tabular-nums">
            {percent.format(Math.round(shown) / 100)}
          </span>
        </p>
        {delta > 0 && (
          <Chip color="success" className="shine mb-1 animate-pop">
            <ArrowUp className="size-3" aria-hidden="true" />
            <Chip.Label>
              {t(($) => $.exerciseDetail.progressDelta, { delta })}
            </Chip.Label>
          </Chip>
        )}
      </div>
      <p className="text-sm leading-6 text-muted">
        {t(($) => $.exerciseDetail.progressHint)}
      </p>
    </div>
  );
}
