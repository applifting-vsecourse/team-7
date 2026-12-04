import { useId } from "react";
import type { ExerciseStep } from "../schemas/exerciseStepsSchema";
import { Checkbox } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

export function ExerciseSteps({
  steps = [],
  checkedIds = [],
  onCheck,
  isDisabled = false,
  headingLevel: Heading = "h3",
}: {
  steps?: ExerciseStep[];
  checkedIds?: string[];
  onCheck?: (id: string, checked: boolean) => void;
  isDisabled?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const { t } = useTranslation();
  const headingId = useId();
  if (steps.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm leading-6">
        <Heading
          id={headingId}
          className={cn(
            "tracking-tight",
            Heading === "h2" ? "text-2xl font-semibold" : "text-sm font-medium",
          )}
        >
          {t(($) => $.exerciseSteps.title)}
        </Heading>
        {onCheck && (
          <span role="status">
            {t(($) => $.exerciseSteps.count, {
              checked: steps.filter(({ id }) => checkedIds.includes(id)).length,
              total: steps.length,
            })}
          </span>
        )}
      </div>
      <ol className="flex flex-col gap-3 text-sm leading-6">
        {steps.map((step, index) => (
          <li key={step.id} className="flex items-start gap-2">
            <span className="w-6 shrink-0" aria-hidden="true">
              {index + 1}.
            </span>
            {onCheck ? (
              <Checkbox
                isSelected={checkedIds.includes(step.id)}
                isDisabled={isDisabled}
                onChange={(checked) => onCheck(step.id, checked)}
                className="min-w-0 flex-1"
              >
                <Checkbox.Content className="items-start gap-3">
                  <Checkbox.Control className="mt-1 shrink-0">
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <span
                    className={cn(
                      "min-w-0 wrap-anywhere whitespace-pre-wrap",
                      checkedIds.includes(step.id) && "text-muted line-through",
                    )}
                  >
                    {step.text}
                  </span>
                </Checkbox.Content>
              </Checkbox>
            ) : (
              <span className="min-w-0 wrap-anywhere whitespace-pre-wrap">
                {step.text}
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
