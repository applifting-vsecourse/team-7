import { type ReactNode, useState } from "react";
import {
  Button,
  type Key,
  ToggleButton,
  ToggleButtonGroup,
  toast,
} from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogMilestones } from "@/features/dogs/api/dogMilestonesQueryOptions";
import type { DogGoalAssignment } from "@/features/dogs/api/dogProfileQueryOptions";
import { DogGoal } from "@/features/dogs/components/DogGoal";
import { MilestoneTimeline } from "@/features/dogs/components/DogMilestones";
import {
  MasteredChip,
  MasteryPrompt,
} from "@/features/dogs/components/MasteryPrompt";
import type { WeeklyStatsData } from "@/features/overview/api/overviewQueryOptions";
import { WeeklyStats } from "@/features/overview/components/WeeklyStats";

/**
 * Dev-only page (/dev/gamification): the real gamification components with
 * mock data and a scenario switcher, so every state can be seen without an
 * account or prepared data. Nothing here talks to the API.
 */
export function GamificationPlayground() {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="playground-heading"
      className="flex min-w-0 flex-1 flex-col gap-12 rounded-3xl bg-surface px-5 pt-4 pb-5 md:px-6 md:pt-5 md:pb-6"
    >
      <div className="flex flex-col gap-2">
        <h1
          id="playground-heading"
          className="text-3xl leading-9 font-semibold tracking-tight"
        >
          {t(($) => $.playground.title)}
        </h1>
        <p className="max-w-200 text-base leading-7 text-muted">
          {t(($) => $.playground.intro)}
        </p>
      </div>
      <WeekDemo />
      <MasteryDemo />
      <MilestonesDemo />
    </section>
  );
}

function Demo({
  id,
  title,
  description,
  controls,
  children,
}: {
  id: string;
  title: string;
  description: string;
  controls: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id={id} className="text-2xl leading-8 font-semibold tracking-tight">
          {title}
        </h2>
        <p className="max-w-200 text-sm leading-6 text-muted">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">{controls}</div>
      {children}
    </section>
  );
}

function Scenarios<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      isDetached
      size="sm"
      selectedKeys={[value]}
      onSelectionChange={(keys: Set<Key>) => onChange([...keys][0] as T)}
      className="flex-wrap"
    >
      {options.map((option) => (
        <ToggleButton key={option.id} id={option.id}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

type WeekScenario = "active" | "paused" | "broken";
const dogNames = ["Mája", "Bára", "Rex"];

function WeekDemo() {
  const { t } = useTranslation();
  const [scenario, setScenario] = useState<WeekScenario>("paused");
  const [dogCount, setDogCount] = useState<"1" | "3">("3");
  const [extra, setExtra] = useState(0);
  const planned = dogCount === "1" ? [5] : [3, 2, 2];
  const base = scenario === "active" ? [2, 1, 0] : [0, 0, 0];
  // Each completion goes to the first dog with something left.
  const done = planned.map((total, index) => base[index] ?? 0);
  for (let left = extra, index = 0; left > 0 && index < done.length;) {
    if (done[index]! < planned[index]!) {
      done[index]!++;
      left--;
    } else index++;
  }
  const completed = done.reduce((sum, value) => sum + value, 0);
  const trainedThisWeek = completed > 0;
  const streakBefore = { active: 6, paused: 6, broken: 0 }[scenario];
  const data: WeeklyStatsData = {
    weekStart: "2026-11-30",
    weekEnd: "2026-12-06",
    completedExercises: completed,
    plannedExercises: planned.reduce((sum, value) => sum + value, 0),
    streakWeeks: streakBefore + (trainedThisWeek ? 1 : 0),
    streakPaused: scenario === "paused" && !trainedThisWeek,
    dogProgress: planned.map((total, index) => ({
      dog: { id: `dog-${index}`, name: dogNames[index]! },
      completed: done[index]!,
      planned: total,
    })),
    trainingMinutes: completed * 20,
    satisfaction: trainedThisWeek ? 4.5 : null,
    successRate: trainedThisWeek ? 0.85 : null,
    successHistory: [],
    planHistory: [],
    trendsLocked: false,
    satisfactionHistory: [],
  };
  return (
    <Demo
      id="demo-week"
      title={t(($) => $.playground.week.title)}
      description={t(($) => $.playground.week.description)}
      controls={
        <>
          <Scenarios
            label={t(($) => $.playground.scenario)}
            value={scenario}
            onChange={(value) => {
              setScenario(value);
              setExtra(0);
            }}
            options={[
              { id: "active", label: t(($) => $.playground.week.active) },
              { id: "paused", label: t(($) => $.playground.week.paused) },
              { id: "broken", label: t(($) => $.playground.week.broken) },
            ]}
          />
          <Scenarios
            label={t(($) => $.playground.week.dogs)}
            value={dogCount}
            onChange={(value) => {
              setDogCount(value);
              setExtra(0);
            }}
            options={[
              { id: "1", label: t(($) => $.playground.week.oneDog) },
              { id: "3", label: t(($) => $.playground.week.threeDogs) },
            ]}
          />
          <Button
            size="sm"
            variant="secondary"
            onPress={() => setExtra(extra + 1)}
          >
            {t(($) => $.playground.completeTraining)}
          </Button>
        </>
      }
    >
      <WeeklyStats data={data} />
    </Demo>
  );
}

type MasteryScenario = "near" | "ready" | "goal";
const goal: Goal = {
  id: "goal-recall",
  name: "Spolehlivé přivolání",
  criterion: "3 čistá přivolání v řadě v rušném prostředí",
  exercises: [
    { id: "e1", name: "Přivolání z 5 metrů", procedure: null, dogCount: 1 },
    { id: "e2", name: "Přivolání od hračky", procedure: null, dogCount: 1 },
    { id: "e3", name: "Přivolání mezi psy", procedure: null, dogCount: 1 },
  ],
  dogs: [],
  dogCount: 1,
};

function MasteryDemo() {
  const { t } = useTranslation();
  const [scenario, setScenario] = useState<MasteryScenario>("ready");
  const [mastered, setMastered] = useState(false);
  const [goalStatus, setGoalStatus] =
    useState<DogGoalAssignment["status"]>("in_progress");
  const [celebrate, setCelebrate] = useState(false);
  const first = scenario === "goal" || mastered ? "mastered" : "in_progress";
  const assignment: DogGoalAssignment = {
    goalId: goal.id,
    status: goalStatus,
    examDate: null,
    examName: null,
    exercises: [
      { exerciseId: "e1", status: first },
      { exerciseId: "e2", status: "mastered" },
      {
        exerciseId: "e3",
        status: scenario === "near" ? "in_progress" : "mastered",
      },
    ],
  };
  return (
    <Demo
      id="demo-mastery"
      title={t(($) => $.playground.mastery.title)}
      description={t(($) => $.playground.mastery.description)}
      controls={
        <Scenarios
          label={t(($) => $.playground.scenario)}
          value={scenario}
          onChange={(value) => {
            setScenario(value);
            setMastered(false);
            setGoalStatus("in_progress");
            setCelebrate(false);
          }}
          options={[
            { id: "near", label: t(($) => $.playground.mastery.near) },
            { id: "ready", label: t(($) => $.playground.mastery.ready) },
            { id: "goal", label: t(($) => $.playground.mastery.goal) },
          ]}
        />
      }
    >
      <div className="flex max-w-200 flex-col gap-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="text-xl leading-7 font-semibold tracking-tight">
              {goal.exercises[0]!.name}
            </h3>
            {first === "mastered" && <MasteredChip celebrate={mastered} />}
          </div>
          {scenario === "ready" && !mastered && (
            <MasteryPrompt
              dogName="Mája"
              isPending={false}
              onMaster={() => setMastered(true)}
            />
          )}
          {scenario === "near" && (
            <p className="text-sm leading-6 text-muted">
              {t(($) => $.playground.mastery.nearHint)}
            </p>
          )}
        </div>
        <DogGoal
          dogId="demo-dog"
          dogName="Mája"
          goal={goal}
          assignment={assignment}
          lastTrainingByExercise={new Map()}
          isPending={false}
          celebrate={celebrate}
          onAction={() => {}}
          onAddExercise={() => {}}
          onRemove={() => {}}
          onStatus={(status) => {
            setGoalStatus(status);
            setCelebrate(status === "completed");
            if (status === "completed") {
              toast.success(
                t(($) => $.status.goalCompleted),
                {
                  description: t(($) => $.status.goalCompletedDescription, {
                    name: goal.name,
                  }),
                },
              );
            }
          }}
        />
      </div>
    </Demo>
  );
}

type MilestoneScenario = "fresh" | "almost" | "year";
const isTrainingMilestone = (count: number) =>
  [1, 5, 10, 25].includes(count) || (count > 0 && count % 50 === 0);
const nextTrainingMilestone = (count: number) =>
  [1, 5, 10, 25].find((value) => value > count) ??
  (Math.floor(count / 50) + 1) * 50;

/** Mock history: trainings spread over `months`, newest first like the API. */
function mockMilestones(
  count: number,
  months: number,
  goals: { name: string; date: string }[],
): DogMilestones {
  const now = Date.parse("2026-11-30T10:00:00Z");
  const start = now - months * 30 * 86400000;
  const at = (time: number) => new Date(time).toISOString();
  const items: DogMilestones["items"] = [];
  for (let n = 1; n <= count; n++) {
    if (isTrainingMilestone(n)) {
      const time = start + ((now - start) * (n - 1)) / Math.max(1, count - 1);
      items.push({ kind: "trainings", count: n, reachedAt: at(time) });
    }
  }
  for (const value of [1, 2, 3, 6, 12, 24].filter((m) => m <= months)) {
    items.push({
      kind: "anniversary",
      months: value,
      reachedAt: at(start + value * 30 * 86400000),
    });
  }
  goals.forEach((item, index) =>
    items.push({
      kind: "goal",
      goal: { id: `goal-${index}`, name: item.name },
      reachedAt: item.date,
    }),
  );
  const next = nextTrainingMilestone(count);
  return {
    items: items.toSorted((a, b) => b.reachedAt.localeCompare(a.reachedAt)),
    next: { count: next, remaining: next - count },
  };
}

function MilestonesDemo() {
  const { t } = useTranslation();
  const [scenario, setScenario] = useState<MilestoneScenario>("almost");
  const [extra, setExtra] = useState(0);
  const base = { fresh: 0, almost: 24, year: 212 }[scenario];
  const months = { fresh: 0, almost: 3, year: 14 }[scenario];
  const goals =
    scenario === "fresh"
      ? []
      : [
          {
            name: "Pozornost v rušném prostředí",
            date: "2026-11-06T10:00:00Z",
          },
        ];
  const count = base + extra;
  return (
    <Demo
      id="demo-milestones"
      title={t(($) => $.playground.milestones.title)}
      description={t(($) => $.playground.milestones.description)}
      controls={
        <>
          <Scenarios
            label={t(($) => $.playground.scenario)}
            value={scenario}
            onChange={(value) => {
              setScenario(value);
              setExtra(0);
            }}
            options={[
              { id: "fresh", label: t(($) => $.playground.milestones.fresh) },
              { id: "almost", label: t(($) => $.playground.milestones.almost) },
              { id: "year", label: t(($) => $.playground.milestones.year) },
            ]}
          />
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              const reached = count + 1;
              setExtra(extra + 1);
              toast.success(
                !isTrainingMilestone(reached)
                  ? t(($) => $.training.saved)
                  : reached === 1
                    ? t(($) => $.milestones.firstTrainingReached, {
                        name: "Mája",
                      })
                    : t(($) => $.milestones.trainingReached, {
                        name: "Mája",
                        count: reached,
                      }),
              );
            }}
          >
            {t(($) => $.playground.completeTraining)}
          </Button>
        </>
      }
    >
      <div className="flex max-w-200 flex-col gap-4">
        <MilestoneTimeline data={mockMilestones(count, months, goals)} />
      </div>
    </Demo>
  );
}
