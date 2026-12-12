import { Label, ProgressBar } from "@heroui/react";
import { useTranslation } from "react-i18next";
export function AssignDogProgress({ step }: { step: 1 | 2 }) {
  const { t } = useTranslation();
  return (
    <ProgressBar
      value={step}
      minValue={0}
      maxValue={2}
      size="sm"
      className="flex flex-col gap-2"
    >
      <Label className="text-xs font-medium text-muted">
        {step === 1
          ? t(($) => $.disciplines.assignDialog.stepDog)
          : t(($) => $.disciplines.assignDialog.stepGoals)}
      </Label>
      <ProgressBar.Track>
        <ProgressBar.Fill />
      </ProgressBar.Track>
    </ProgressBar>
  );
}
