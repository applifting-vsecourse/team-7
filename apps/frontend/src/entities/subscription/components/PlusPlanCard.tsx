import type { ReactNode } from "react";
import { ChartLine, CircleCheck, Heart, Video } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import DogOne from "@/assets/plans/dog-1.jpg";
import DogTwo from "@/assets/plans/dog-2.jpg";
import DogThree from "@/assets/plans/dog-3.jpg";
import DogFour from "@/assets/plans/dog-4.jpg";
import { planValues } from "@/entities/subscription/plans";

import { type Benefit, PlanCard } from "./PlanCard";

export function PlusPlanCard({
  dogLimit,
  trialAvailable,
  compact,
  extraBenefit,
  children,
}: {
  dogLimit: number;
  trialAvailable: boolean;
  compact?: boolean;
  extraBenefit: Benefit;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <PlanCard
      isPlus
      compact={compact}
      dogs={[DogOne, DogTwo, DogThree, DogFour]}
      name={t(($) => $.landing.plans.plus)}
      badge={
        trialAvailable
          ? t(($) => $.landing.plans.trialChip, planValues)
          : undefined
      }
      tagline={t(($) => $.landing.plans.plusTagline)}
      price={t(($) => $.landing.plans.price, { price: planValues.monthly })}
      perMonth={t(($) => $.landing.plans.perMonth)}
      terms={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p>{t(($) => $.landing.plans.orYearly, planValues)}</p>
          <Chip color="success" size="sm" variant="primary">
            <Chip.Label>
              {t(($) => $.landing.plans.yearlySaving, planValues)}
            </Chip.Label>
          </Chip>
        </div>
      }
      benefits={[
        { icon: CircleCheck, text: t(($) => $.landing.plans.everythingFree) },
        {
          icon: Heart,
          text: t(($) => $.limits.unlimited, { limit: dogLimit }),
        },
        { icon: Video, text: t(($) => $.limits.videosBenefit) },
        { icon: ChartLine, text: t(($) => $.limits.statsBenefit) },
        extraBenefit,
      ]}
      action={children}
    />
  );
}
