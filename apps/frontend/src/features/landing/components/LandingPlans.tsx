import {
  Calendar,
  ChartColumn,
  Flag,
  Heart,
  Link as LinkIcon,
  Star,
} from "@gravity-ui/icons";
import { buttonVariants } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import DogOne from "@/assets/plans/dog-1.jpg";
import {
  type Benefit,
  PlanCard,
} from "@/entities/subscription/components/PlanCard";
import { PlusPlanCard } from "@/entities/subscription/components/PlusPlanCard";
import {
  FREE_DOG_LIMIT,
  FREE_GOAL_LIMIT,
  PLUS_DOG_LIMIT,
  planValues,
} from "@/entities/subscription/plans";
import { pluralForm } from "@/lib/plural";

/**
 * Pricing on the landing page: Free and Plus side by side (stacked on phones),
 * with monthly and yearly prices, the trial and what each plan includes.
 */
export function LandingPlans() {
  const { t } = useTranslation();
  const freeBenefits: Benefit[] = [
    {
      icon: Heart,
      text: t(($) => $.landing.plans.dogCount[pluralForm(FREE_DOG_LIMIT)], {
        count: FREE_DOG_LIMIT,
      }),
    },
    {
      icon: Flag,
      text: t(($) => $.landing.plans.goalCount[pluralForm(FREE_GOAL_LIMIT)], {
        count: FREE_GOAL_LIMIT,
      }),
    },
    { icon: Calendar, text: t(($) => $.landing.plans.planAndCalendar) },
    { icon: Star, text: t(($) => $.landing.plans.records) },
    { icon: ChartColumn, text: t(($) => $.landing.plans.weeklyOverview) },
  ];
  return (
    <section
      aria-labelledby="landing-plans"
      className="flex w-full max-w-content flex-col gap-10 px-6 py-16 sm:px-10 md:px-16"
    >
      <div className="flex max-w-2xl flex-col gap-3">
        <h2
          id="landing-plans"
          className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl"
        >
          {t(($) => $.landing.plans.heading)}
        </h2>
        <p className="text-muted">
          {t(($) => $.landing.plans.lead, planValues)}
        </p>
      </div>
      <ul className="grid gap-6 md:grid-cols-2">
        <li>
          <PlanCard
            dogs={[DogOne]}
            name={t(($) => $.landing.plans.free)}
            tagline={t(($) => $.landing.plans.freeTagline)}
            price={t(($) => $.landing.plans.price, { price: 0 })}
            perMonth={t(($) => $.landing.plans.perMonth)}
            terms={<p>{t(($) => $.landing.plans.freeTerm)}</p>}
            benefits={freeBenefits}
          />
        </li>
        <li>
          <PlusPlanCard
            dogLimit={PLUS_DOG_LIMIT}
            trialAvailable
            extraBenefit={{
              icon: LinkIcon,
              text: t(($) => $.landing.plans.sharing),
            }}
          >
            <Link
              to={ROUTES.signup}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t(($) => $.limits.startTrial, planValues)}
            </Link>
          </PlusPlanCard>
        </li>
      </ul>
    </section>
  );
}
