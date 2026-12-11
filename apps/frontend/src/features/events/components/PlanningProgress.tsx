import { Tabs } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

type Props = {
  step: number;
  kind: "exercise" | "lesson";
  onKindChange: (kind: "exercise" | "lesson") => void;
};

export function PlanningProgress({ step, kind, onKindChange }: Props) {
  const { t } = useTranslation();
  const lesson = kind === "lesson";
  return (
    <>
      {step === 1 && (
        <Tabs
          selectedKey={kind}
          onSelectionChange={(key) => onKindChange(key as typeof kind)}
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label={t(($) => $.planning.kind)}>
              <Tabs.Tab id="exercise">
                {t(($) => $.planning.kindOwn)}
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="lesson">
                {t(($) => $.planning.kindLesson)}
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      )}
      <div className="flex flex-col gap-2" aria-live="polite">
        <p className="text-xs font-medium text-muted">
          {lesson
            ? step === 1
              ? t(($) => $.planning.lessonStepDog)
              : t(($) => $.planning.lessonStepTime)
            : step === 1
              ? t(($) => $.planning.stepDog)
              : step === 2
                ? t(($) => $.planning.stepExercises)
                : t(($) => $.planning.stepTimes)}
        </p>
        <div className="flex gap-1" aria-hidden="true">
          {(lesson ? [1, 2] : [1, 2, 3]).map((value) => (
            <span
              key={value}
              className={cn(
                "h-1 flex-1 rounded-full",
                value <= step ? "bg-accent" : "bg-default",
              )}
            />
          ))}
        </div>
      </div>
    </>
  );
}
