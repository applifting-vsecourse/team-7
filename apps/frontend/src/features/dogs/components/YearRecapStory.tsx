import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import type { YearRecap } from "../api/dogYearRecapQueryOptions";
import { ArrowUp, CircleCheck, Flame, Xmark } from "@gravity-ui/icons";
import { Button, Chip, Modal, toast } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { Burst } from "@/components/Burst";
import { useCountUp } from "@/hooks/useCountUp";
import { motionSeconds } from "@/lib/motion";
import { capitalizeFirst, cn } from "@/lib/utils";

const SLIDE_SECONDS = 6;
// Blue / black / white, in the design system's tokens.
const tones = {
  accent: "bg-accent text-accent-foreground",
  ink: "bg-foreground text-background",
  paper: "bg-background text-foreground",
};

function Count({ value }: { value: number }) {
  return <>{Math.round(useCountUp(value))}</>;
}

type Slide = { tone: keyof typeof tones; body: ReactNode };

/**
 * US-016: the dog's year as a story over the whole screen. Tap right (or →)
 * for the next slide, left (←) for the previous; slides advance on their own
 * unless motion is reduced.
 */
export function YearRecapStory({
  recap,
  dogName,
  onClose,
}: {
  recap: YearRecap;
  dogName: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "cs";
  const [step, setStep] = useState(0);
  const [reduced] = useState(() => motionSeconds("--motion-base") === 0);
  const month = (index: number, style: "long" | "narrow") =>
    new Intl.DateTimeFormat(locale, { month: style }).format(
      new Date(recap.year, index, 15),
    );
  const busiest = recap.perMonth.indexOf(Math.max(...recap.perMonth));
  const unit = (kind: "hour" | "week", value: number) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit: kind,
      unitDisplay: "long",
    }).format(value);
  const kicker = "text-base font-semibold opacity-85";
  const huge =
    "text-8xl leading-[0.9] font-extrabold tracking-tighter tabular-nums";
  const title = "text-4xl leading-tight font-extrabold tracking-tight";

  const slides: Slide[] = [
    {
      tone: "accent",
      body: (
        <>
          <p className={kicker}>TrainLoop · {recap.year}</p>
          <p className={title}>
            {t(($) => $.yearRecap.intro, { name: dogName })}
          </p>
          <p className={kicker}>{t(($) => $.yearRecap.tapHint)}</p>
        </>
      ),
    },
    {
      tone: "ink",
      body: (
        <>
          <p className={kicker}>{t(($) => $.yearRecap.together)}</p>
          <p className={cn(huge, "animate-slam")}>
            <Count value={recap.trainings} />
          </p>
          <p className="text-3xl font-extrabold tracking-tight">
            {t(($) => $.yearRecap.trainings)}
          </p>
          <p className={kicker}>
            {t(($) => $.yearRecap.hours, {
              hours: unit("hour", Math.round(recap.minutes / 60)),
            })}
          </p>
        </>
      ),
    },
    {
      tone: "paper",
      body: (
        <>
          <p className={kicker}>{t(($) => $.yearRecap.busiest)}</p>
          <p className={title}>{capitalizeFirst(month(busiest, "long"))}</p>
          <div
            role="img"
            aria-label={t(($) => $.yearRecap.perMonth)}
            className="grid h-44 grid-cols-12 items-end gap-1.5"
          >
            {recap.perMonth.map((count, index) => (
              <span
                key={index}
                className={cn(
                  "h-full w-full rounded-t-md bar-fill",
                  index === busiest ? "bg-accent" : "bg-accent-soft",
                )}
                style={
                  {
                    "--ratio": count / Math.max(1, recap.perMonth[busiest]!),
                    "--i": index,
                  } as CSSProperties
                }
              />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="grid grid-cols-12 gap-1.5 text-center text-xs opacity-75"
          >
            {recap.perMonth.map((_, index) => (
              <span key={index}>{month(index, "narrow")}</span>
            ))}
          </div>
        </>
      ),
    },
  ];
  if (recap.topExercises.length > 0) {
    slides.push({
      tone: "ink",
      body: (
        <>
          <p className={kicker}>{t(($) => $.yearRecap.top)}</p>
          <ol className="flex stagger flex-col gap-4">
            {recap.topExercises.map((exercise, index) => (
              <li
                key={exercise.id}
                className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 text-xl font-bold tracking-tight"
              >
                <span className="text-3xl font-extrabold opacity-60">
                  {index + 1}
                </span>
                <span className="min-w-0">{exercise.name}</span>
                <span className="text-sm opacity-80">
                  {t(($) => $.yearRecap.times, { count: exercise.count })}
                </span>
              </li>
            ))}
          </ol>
        </>
      ),
    });
  }
  if (recap.biggestLeap) {
    const { exercise, from, to } = recap.biggestLeap;
    slides.push({
      tone: "accent",
      body: (
        <>
          <p className={kicker}>{t(($) => $.yearRecap.leap)}</p>
          <p className="text-2xl font-bold tracking-tight">{exercise.name}</p>
          <p className="flex flex-wrap items-end gap-3">
            <span className="text-4xl font-extrabold opacity-60">{from} %</span>
            <span className={cn(huge, "animate-slam text-7xl")}>
              <Count value={to} /> %
            </span>
          </p>
          {/* Green marks only the improvement. */}
          <Chip color="success" variant="primary" className="shine self-start">
            <ArrowUp className="size-3" aria-hidden="true" />
            <Chip.Label>
              {t(($) => $.exerciseDetail.progressDelta, { delta: to - from })}
            </Chip.Label>
          </Chip>
        </>
      ),
    });
  }
  slides.push({
    tone: "ink",
    body: (
      <>
        <p className={kicker}>{t(($) => $.yearRecap.type)}</p>
        <p className={cn(title, "animate-slam text-5xl")}>
          {t(($) => $.yearRecap.types[recap.handlerType.kind])}
        </p>
        <p className={kicker}>
          {t(($) => $.yearRecap.typeText[recap.handlerType.kind], {
            share: recap.handlerType.share,
          })}
        </p>
        <p className={cn(kicker, "flex items-center gap-2")}>
          <Flame className="size-5" aria-hidden="true" />
          {t(($) => $.yearRecap.streak, {
            weeks: unit("week", recap.longestStreakWeeks),
          })}
        </p>
      </>
    ),
  });
  if (recap.goals.length > 0) {
    slides.push({
      tone: "paper",
      body: (
        <>
          <p className={kicker}>{t(($) => $.yearRecap.goals)}</p>
          <ul className="flex stagger flex-col gap-3">
            {recap.goals.map((goal) => (
              <li key={goal.id} className="flex items-center gap-3">
                <CircleCheck
                  className="size-6 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span className="text-lg font-semibold tracking-tight">
                  {goal.name}
                </span>
              </li>
            ))}
          </ul>
        </>
      ),
    });
  }
  const summary = t(($) => $.yearRecap.shareText, {
    name: dogName,
    year: recap.year,
    trainings: recap.trainings,
    goals: recap.goals.length,
    weeks: recap.longestStreakWeeks,
  });
  slides.push({
    tone: "accent",
    body: (
      <>
        <Burst />
        <div className="flex animate-pop flex-col gap-4 rounded-3xl bg-background p-5 text-foreground">
          <p className="text-sm font-semibold text-muted">
            TrainLoop · {recap.year}
          </p>
          <p className="text-2xl font-bold tracking-tight">{dogName}</p>
          <dl className="grid grid-cols-2 gap-4">
            {[
              [recap.trainings, t(($) => $.yearRecap.trainings)],
              [recap.goals.length, t(($) => $.yearRecap.goalsShort)],
              [recap.longestStreakWeeks, t(($) => $.yearRecap.streakShort)],
              [
                Math.round(recap.minutes / 60),
                t(($) => $.yearRecap.hoursShort),
              ],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col">
                <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                <dt className="text-sm text-muted">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
        <p className={cn(kicker, "text-center")}>
          {t(($) => $.yearRecap.thanks, { name: dogName })}
        </p>
      </>
    ),
  });

  const last = step === slides.length - 1;
  const go = (next: number) =>
    setStep(Math.min(Math.max(next, 0), slides.length - 1));
  useEffect(() => {
    if (reduced || last) return;
    const timer = setTimeout(() => setStep(step + 1), SLIDE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [reduced, last, step]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(step + 1);
      if (event.key === "ArrowLeft") go(step - 1);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `TrainLoop ${recap.year}`,
          text: summary,
        });
      } else {
        await navigator.clipboard.writeText(summary);
        toast.success(t(($) => $.yearRecap.copied));
      }
    } catch {
      // The handler closed the share sheet; nothing to report.
    }
  };

  const slide = slides[step]!;
  return (
    <Modal isOpen onOpenChange={(open) => !open && onClose()}>
      <Modal.Backdrop>
        <Modal.Container size="full">
          <Modal.Dialog
            aria-label={t(($) => $.yearRecap.title, {
              name: dogName,
              year: recap.year,
            })}
            className="p-0"
          >
            <div
              className={cn(
                "relative flex min-h-dvh flex-col gap-6 overflow-hidden px-6 pt-6 pb-8 state-colors",
                tones[slide.tone],
              )}
            >
              <div className="flex gap-1" aria-hidden="true">
                {slides.map((_, index) => (
                  <span
                    key={index}
                    className="h-1 flex-1 overflow-hidden rounded-full bg-current/30"
                  >
                    <span
                      key={index === step ? `now-${step}` : index}
                      className={cn(
                        "block h-full bg-current",
                        index < step || (index === step && (reduced || last))
                          ? ""
                          : index === step
                            ? "story-progress"
                            : "scale-x-0",
                      )}
                      style={
                        {
                          "--story-duration": `${SLIDE_SECONDS}s`,
                        } as CSSProperties
                      }
                    />
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">
                  {t(($) => $.yearRecap.progress, {
                    current: step + 1,
                    total: slides.length,
                  })}
                </span>
                <Button
                  isIconOnly
                  variant="ghost"
                  aria-label={t(($) => $.yearRecap.close)}
                  className="text-current"
                  onPress={onClose}
                >
                  <Xmark className="size-6" aria-hidden="true" />
                </Button>
              </div>
              <div
                key={step}
                className="relative z-0 mx-auto flex w-full max-w-md flex-1 stagger flex-col justify-center gap-5"
              >
                {slide.body}
              </div>
              {/* Tap zones like a story: left third back, the rest forward. */}
              <div className="absolute inset-x-0 top-24 bottom-28 z-10 grid grid-cols-[1fr_2fr]">
                <button
                  type="button"
                  aria-label={t(($) => $.yearRecap.previous)}
                  className="outline-none focus-visible:focus-ring"
                  onClick={() => go(step - 1)}
                />
                <button
                  type="button"
                  aria-label={t(($) => $.yearRecap.next)}
                  className="outline-none focus-visible:focus-ring"
                  onClick={() => go(step + 1)}
                />
              </div>
              <div className="relative z-20 mx-auto flex w-full max-w-md flex-wrap gap-3">
                {last ? (
                  <>
                    <Button
                      className="flex-auto bg-background text-foreground"
                      onPress={() => void share()}
                    >
                      {t(($) => $.yearRecap.share)}
                    </Button>
                    <Button
                      variant="ghost"
                      className="flex-auto text-current"
                      onPress={() => setStep(0)}
                    >
                      {t(($) => $.yearRecap.again)}
                    </Button>
                  </>
                ) : (
                  <p className="w-full text-center text-sm opacity-70">
                    {t(($) => $.yearRecap.tapHint)}
                  </p>
                )}
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
