import { RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  CUSTOM,
  type DisciplineOption,
} from "@/features/dogs/lib/disciplineChoices";

import { DisciplineRadio } from "./DisciplineRadio";

type Props = {
  items: DisciplineOption[];
  label: string;
  disciplineId: string;
  onChange: (value: string) => void;
  withCustom?: boolean;
};

export function DisciplineOptions({
  items,
  label,
  disciplineId,
  onChange,
  withCustom,
}: Props) {
  const { t } = useTranslation();
  return (
    <RadioGroup aria-label={label} value={disciplineId} onChange={onChange}>
      {items.map((option) => (
        <DisciplineRadio key={option.value} {...option} />
      ))}
      {withCustom && (
        <DisciplineRadio
          value={CUSTOM}
          name={t(($) => $.onboarding.disciplineDialog.custom)}
          description={t(($) => $.onboarding.disciplineDialog.customHint)}
        />
      )}
    </RadioGroup>
  );
}
