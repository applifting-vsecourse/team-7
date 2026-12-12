import type { ReactNode } from "react";
import { Button } from "@heroui/react";
import type { TFunction } from "i18next";

import type { homeScreenBrowser } from "@/entities/onboarding/lib/install";
import type { Step, StepId } from "@/entities/onboarding/lib/steps";

import type { useOnboardingTour } from "@/features/onboarding/hooks/useOnboardingTour";
import type { TourBubble } from "@/features/onboarding/lib/tourSpotlight";

type Options = Pick<
  ReturnType<typeof useOnboardingTour>,
  | "tour"
  | "isMobile"
  | "viaMenu"
  | "ownDiscipline"
  | "leave"
  | "closeInstall"
  | "dogName"
> & {
  step: StepId;
  config: Step;
  browser: ReturnType<typeof homeScreenBrowser>;
  t: TFunction;
};

export function tourBubble({
  tour,
  isMobile,
  viaMenu,
  ownDiscipline,
  leave,
  closeInstall,
  dogName,
  step,
  config,
  browser,
  t,
}: Options): TourBubble {
  const position = tour.steps.indexOf(step) + 1;
  const label =
    step === "welcome" || !tour.step
      ? t(($) => $.onboarding.label)
      : t(($) => $.onboarding.stepOf, {
          current: position,
          total: tour.steps.length,
        });
  const isLast = position === tour.steps.length;
  const skip = (
    <Button size="sm" variant="ghost" onPress={leave}>
      {step === "install"
        ? t(($) => $.onboarding.later)
        : t(($) => $.onboarding.skip)}
    </Button>
  );
  const back = config.back && tour.step && !ownDiscipline && (
    <Button size="sm" variant="secondary" onPress={() => tour.go(config.back!)}>
      {t(($) => $.onboarding.back)}
    </Button>
  );
  const footer = (primary?: ReactNode) => (
    <>
      {skip}
      <span className="flex-1" />
      {back}
      {primary}
    </>
  );
  const nextButton = (
    <Button size="sm" onPress={tour.next}>
      {isLast ? t(($) => $.onboarding.finish) : t(($) => $.onboarding.next)}
    </Button>
  );

  const touch = isMobile ? "bodyTouch" : "body";
  return {
    label,
    onClose: leave,
    ...(step === "welcome"
      ? {
          title: t(($) => $.onboarding.steps.welcome.title),
          body: t(($) => $.onboarding.steps.welcome.body),
          footer: footer(
            <Button size="sm" onPress={() => tour.go("addDog")}>
              {t(($) => $.onboarding.start)}
            </Button>,
          ),
        }
      : step === "addDog" && viaMenu
        ? {
            title: t(($) => $.onboarding.steps.menu.title),
            body: t(($) => $.onboarding.steps.menu.body),
            footer: footer(),
          }
        : step === "addDog"
          ? {
              title: t(($) => $.onboarding.steps.addDog.title),
              body: t(($) => $.onboarding.steps.addDog[touch]),
              footer: footer(),
            }
          : step === "dogProfile"
            ? {
                title: t(($) => $.onboarding.steps.dogProfile.title, {
                  name: dogName,
                }),
                body: t(($) => $.onboarding.steps.dogProfile.body),
                footer: footer(nextButton),
              }
            : ownDiscipline
              ? {
                  title: t(($) =>
                    tour.data?.hasGoal
                      ? $.onboarding.steps.ownExercise.title
                      : $.onboarding.steps.ownGoal.title,
                  ),
                  body: t(($) =>
                    tour.data?.hasGoal
                      ? $.onboarding.steps.ownExercise.body
                      : $.onboarding.steps.ownGoal.body,
                  ),
                  footer: footer(),
                }
              : step === "openCalendar"
                ? {
                    title: t(($) => $.onboarding.steps.openCalendar.title),
                    body: t(($) => $.onboarding.steps.openCalendar[touch]),
                    footer: footer(),
                  }
                : step === "install" && browser
                  ? {
                      title: t(($) => $.onboarding.steps.install.title),
                      body: (
                        <>
                          {t(($) => $.onboarding.steps.install.body)}
                          <ol className="list-decimal pl-5">
                            <li>
                              {t(
                                ($) =>
                                  $.onboarding.steps.install[browser].share,
                              )}
                            </li>
                            <li>
                              {t(
                                ($) => $.onboarding.steps.install[browser].add,
                              )}
                            </li>
                            <li>
                              {t(
                                ($) =>
                                  $.onboarding.steps.install[browser].confirm,
                              )}
                            </li>
                          </ol>
                        </>
                      ),
                      footer: footer(
                        <Button size="sm" onPress={closeInstall}>
                          {t(($) => $.onboarding.done)}
                        </Button>,
                      ),
                    }
                  : {
                      // assignDiscipline, schedule, event, views
                      title: t(($) => $.onboarding.steps[step].title),
                      body: t(($) => $.onboarding.steps[step].body),
                      footer: footer(config.action ? undefined : nextButton),
                    }),
  };
}
