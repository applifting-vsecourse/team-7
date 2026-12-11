import { type CSSProperties, useRef, useState } from "react";
import type { ScheduledEvent } from "../api/eventsQueryOptions";
import type { ScheduleValues } from "../schemas/scheduleSchema";
import {
  Calendar,
  ChevronRight,
  CircleCheck,
  EllipsisVertical,
  Circle,
  Star,
  StarFill,
  TrashBin,
  Play,
  Stopwatch,
} from "@gravity-ui/icons";
import {
  Alert,
  Button,
  buttonVariants,
  Chip,
  Dropdown,
  FieldError,
  Form,
  Label,
  Modal,
  Radio,
  RadioGroup,
  TextArea,
  TextField,
  toast,
  useMediaQuery,
} from "@heroui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { format, isBefore, parseISO, startOfDay } from "date-fns";
import { useAtom } from "jotai";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { ExerciseSteps } from "@/components/ExerciseSteps";
import { translateMessage } from "@/i18n/messages";
import { transitionName } from "@/lib/utils";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  clickerAtom,
  formatTimer,
  type Measurement,
} from "@/features/clicker/atoms/clickerAtom";
import { DogStat } from "@/features/dogs/components/DogStat";
import { ExerciseVideos } from "@/features/videos/components/ExerciseVideos";

import { checkedExerciseStepsAtom } from "../atoms/checkedExerciseStepsAtom";
import { isDuplicateDayError } from "../hooks/useMoveEvent";
import { useScheduledEventActions } from "../hooks/useScheduledEventActions";
import { withCheckedSteps } from "../lib/checkedSteps";
import { recurrenceDates, sameRepeatRule } from "../lib/recurrence";
import {
  eventResultSchema,
  type EventResultValues,
} from "../schemas/eventResultSchema";
import { futureScheduleSchema } from "../schemas/scheduleSchema";
import { ExerciseProcedure } from "./ExerciseProcedure";
import { RepeatFields } from "./RepeatFields";
import { ScheduleFields } from "./ScheduleFields";
import { TrainingMeta } from "./TrainingMeta";

export function ScheduledExerciseDialog({
  event,
  onClose,
  initialMeasurement,
  onSaved,
  onStartClicker,
}: {
  event: ScheduledEvent;
  onClose: () => void;
  initialMeasurement?: Measurement;
  onSaved?: () => void;
  onStartClicker?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useSession();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [activeClicker, setActiveClicker] = useAtom(clickerAtom);
  const [measurement, setMeasurement] = useState<Measurement | null>(
    () =>
      initialMeasurement ??
      (event.elapsedSeconds != null &&
      event.successfulAttempts != null &&
      event.totalAttempts != null
        ? {
            successfulAttempts: event.successfulAttempts,
            totalAttempts: event.totalAttempts,
            elapsedSeconds: event.elapsedSeconds,
          }
        : null),
  );
  const clickerBlocked = Boolean(
    activeClicker &&
    !(activeClicker.event.id === event.id && activeClicker.view === "review"),
  );
  const [today] = useState(() => new Date());
  const [mode, setMode] = useState<"result" | "schedule">("result");
  const [scopeDialog, setScopeDialog] = useState<"delete" | "schedule" | null>(
    null,
  );
  const [scope, setScope] = useState<"single" | "following">("single");
  const actions = useScheduledEventActions(event.id, () => {
    onSaved?.();
    onClose();
  });
  const lesson = event.kind === "lesson";
  const [videosBusy, setVideosBusy] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const busy = actions.isPending || videosBusy;
  const completed = Boolean(event.completedAt);
  const [checkedSteps, setCheckedSteps] = useAtom(checkedExerciseStepsAtom);
  const checklistKey = `${user?.id ?? ""}:${event.id}`;
  const overdue = isBefore(parseISO(event.startsAt), startOfDay(today));
  const result = useForm<EventResultValues>({
    resolver: zodResolver(eventResultSchema),
    defaultValues:
      initialMeasurement &&
      activeClicker?.event.id === event.id &&
      activeClicker.resultDraft
        ? activeClicker.resultDraft
        : { rating: event.rating ?? 0, note: event.note ?? "" },
  });
  const schedule = useForm<ScheduleValues>({
    // An unchanged rule can end before the new date of a single exception.
    // Validate the new timing without requiring that old rule to extend.
    resolver: (values, context, options) =>
      zodResolver(futureScheduleSchema)(
        {
          ...values,
          exercises: values.exercises.map((item) =>
            event.series && sameRepeatRule(item.repeat, event.series)
              ? { ...item, repeat: null }
              : item,
          ),
        },
        context,
        options,
      ),
    defaultValues: {
      exercises: [
        {
          // Only keys the form row; a lesson has no exercise and none is sent.
          exerciseId: event.exercise?.id ?? event.id,
          date: format(parseISO(event.startsAt), "yyyy-MM-dd"),
          time: format(parseISO(event.startsAt), "HH:mm"),
          durationMinutes: event.durationMinutes,
          repeat: event.series
            ? {
                days: event.series.days,
                endType: event.series.endType,
                weeks: event.series.weeks,
                until: event.series.until.slice(0, 10),
              }
            : null,
        },
      ],
    },
  });
  const row = useWatch({ control: schedule.control, name: "exercises.0" });
  const ruleChanged =
    Boolean(event.series) && !sameRepeatRule(row.repeat, event.series);
  const occurrences = recurrenceDates(
    row,
    row.repeat?.endType === "weeks" &&
      event.series?.endType === "weeks" &&
      row.repeat.weeks === event.series.weeks
      ? event.series.until
      : undefined,
  );
  const last = occurrences.at(-1);
  const impact =
    ruleChanged && row.repeat && last
      ? t(($) => $.recurrence.ruleImpact, {
          count: Math.max(0, occurrences.length - 1),
          last: new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
            weekday: "short",
            day: "numeric",
            month: "numeric",
          }).format(parseISO(last)),
        })
      : undefined;
  const saveSchedule = (selectedScope: "single" | "following") => {
    const value = schedule.getValues().exercises[0]!;
    actions.reschedule.mutate({
      startsAt: new Date(`${value.date}T${value.time}`),
      durationMinutes: value.durationMinutes,
      ...(event.seriesId ? { scope: selectedScope } : {}),
      ...(ruleChanged || (!event.series && value.repeat)
        ? { repeat: value.repeat ?? null }
        : {}),
    });
  };
  const rating = useWatch({ control: result.control, name: "rating" });
  const closeDialog = () => {
    const resultDraft = result.getValues();
    // A deleted clicker result means the handler doesn't want it; closing must
    // not resume the clicker with the deleted attempts.
    const discardClicker = Boolean(initialMeasurement) && !measurement;
    setActiveClicker((current) => {
      if (current?.event.id !== event.id || current.view !== "review") {
        return current;
      }
      return discardClicker ? null : { ...current, resultDraft };
    });
    onClose();
  };
  const startClicker = () => {
    if (!user || clickerBlocked || !event.exercise) return;
    const previous = measurement;
    setActiveClicker({
      event,
      userId: user.id,
      startedAt: Date.now(),
      attempts: [],
      view: "full",
      resultDraft: result.getValues(),
    });
    if (previous) {
      toast.success(
        t(($) => $.clicker.resultDeleted),
        {
          actionProps: {
            children: t(($) => $.training.undo),
            variant: "ghost",
            onPress: () =>
              setActiveClicker((current) =>
                current && current.event.id !== event.id
                  ? current
                  : {
                      event,
                      userId: user.id,
                      startedAt: Date.now() - previous.elapsedSeconds * 1000,
                      attempts: [
                        ...Array<boolean>(previous.successfulAttempts).fill(
                          true,
                        ),
                        ...Array<boolean>(
                          previous.totalAttempts - previous.successfulAttempts,
                        ).fill(false),
                      ],
                      elapsedSeconds: previous.elapsedSeconds,
                      view: "review",
                      resultDraft: result.getValues(),
                    },
              ),
          },
        },
      );
    }
    (onStartClicker ?? onClose)();
  };
  // Stars that change animate one after another, counted from the previous rating.
  const [shownRating, setShownRating] = useState(rating);
  const [fillFrom, setFillFrom] = useState(0);
  if (rating !== shownRating) {
    setFillFrom(shownRating);
    setShownRating(rating);
  }
  if (scopeDialog) {
    return (
      <EventScopeDialog
        event={event}
        kind={scopeDialog}
        scope={scope}
        time={row.time}
        onScopeChange={setScope}
        busy={busy}
        error={actions.isError}
        onBack={() => {
          actions.reset();
          setScopeDialog(null);
        }}
        onClose={closeDialog}
        onConfirm={() =>
          scopeDialog === "delete"
            ? actions.remove.mutate(scope)
            : saveSchedule(scope)
        }
      />
    );
  }
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={!busy}
      isKeyboardDismissDisabled={busy}
      onOpenChange={(open) => {
        if (!open && !busy) closeDialog();
      }}
    >
      <Modal.Container
        size="lg"
        scroll={isMobile ? "outside" : "inside"}
        className="grow-from-trigger"
      >
        {/* Shares the tile's name, so the tile grows into this dialog. */}
        <Modal.Dialog
          className="bg-background sm:max-w-160"
          style={transitionName("event", event.id)}
        >
          <Modal.CloseTrigger
            ref={closeButtonRef}
            isDisabled={busy}
            aria-label={t(($) => $.training.cancel)}
          />
          <Modal.Header className="flex-row items-start justify-between gap-3 pr-8">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Modal.Heading className="text-2xl font-semibold tracking-tight">
                {mode === "schedule"
                  ? t(($) => $.recurrence.editTitle)
                  : (event.exercise?.name ?? t(($) => $.lesson.title))}
              </Modal.Heading>
              {mode === "result" && (completed || overdue) && (
                <div className="flex flex-wrap items-center gap-2">
                  <Chip
                    color={completed ? "success" : "warning"}
                    variant="soft"
                    size="lg"
                  >
                    {completed && (
                      <CircleCheck className="size-3.5" aria-hidden="true" />
                    )}
                    <Chip.Label>
                      {completed
                        ? t(($) => $.training.completed)
                        : t(($) => $.training.unfinished)}
                    </Chip.Label>
                  </Chip>
                  {completed && event.exercise && (
                    <Link
                      to="/dogs/$dogId/exercises/$exerciseId"
                      params={{
                        dogId: event.dogId,
                        exerciseId: event.exercise.id,
                      }}
                      className={buttonVariants({
                        variant: "ghost",
                        size: "sm",
                      })}
                    >
                      {t(($) => $.training.detail)}
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}
            </div>
            {mode === "result" && (
              <Dropdown>
                <Button
                  variant="tertiary"
                  isIconOnly
                  isDisabled={busy}
                  aria-label={t(($) => $.training.menu)}
                >
                  <EllipsisVertical className="size-4" aria-hidden="true" />
                </Button>
                <Dropdown.Popover placement="bottom end">
                  <Dropdown.Menu
                    onAction={(key) => {
                      if (key === "schedule") {
                        actions.reset();
                        setMode("schedule");
                      } else if (key === "delete" && event.seriesId) {
                        actions.reset();
                        setScope("single");
                        setScopeDialog("delete");
                      } else if (key === "delete") {
                        actions.reset();
                        actions.remove.mutate(undefined);
                      } else if (key === "reopen") {
                        actions.reset();
                        actions.reopen.mutate();
                      }
                    }}
                  >
                    {completed ? (
                      <Dropdown.Item
                        id="reopen"
                        textValue={
                          overdue
                            ? t(($) => $.training.markUnfinished)
                            : t(($) => $.training.reopen)
                        }
                      >
                        <Circle className="size-4" aria-hidden="true" />
                        <Label>
                          {overdue
                            ? t(($) => $.training.markUnfinished)
                            : t(($) => $.training.reopen)}
                        </Label>
                      </Dropdown.Item>
                    ) : (
                      <Dropdown.Item
                        id="schedule"
                        textValue={t(($) => $.training.move)}
                      >
                        <Calendar className="size-4" aria-hidden="true" />
                        <Label>{t(($) => $.training.move)}</Label>
                      </Dropdown.Item>
                    )}
                    <Dropdown.Item
                      id="delete"
                      variant="danger"
                      className="text-danger"
                      textValue={t(($) => $.training.delete)}
                    >
                      <TrashBin className="size-4" aria-hidden="true" />
                      <Label>{t(($) => $.training.delete)}</Label>
                    </Dropdown.Item>
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown>
            )}
          </Modal.Header>
          <Form
            validationBehavior="aria"
            onSubmit={(formEvent) => {
              if (busy) {
                formEvent.preventDefault();
                return;
              }
              if (mode === "schedule") {
                void schedule.handleSubmit((values) => {
                  const value = values.exercises[0]!;
                  const timingChanged =
                    new Date(`${value.date}T${value.time}`).toISOString() !==
                      new Date(event.startsAt).toISOString() ||
                    value.durationMinutes !== event.durationMinutes;
                  if (event.seriesId && !ruleChanged && !timingChanged) {
                    closeDialog();
                  } else if (event.seriesId && !ruleChanged && timingChanged) {
                    setScope("single");
                    setScopeDialog("schedule");
                  } else {
                    saveSchedule("following");
                  }
                })(formEvent);
              } else if (lesson) {
                formEvent.preventDefault();
                if (!completed) {
                  actions.reset();
                  actions.saveResult.mutate({});
                }
              } else if (mode === "result") {
                void result.handleSubmit((values) => {
                  actions.reset();
                  actions.saveResult.mutate({
                    ...values,
                    ...(measurement ??
                      (event.elapsedSeconds != null || initialMeasurement
                        ? {
                            successfulAttempts: null,
                            totalAttempts: null,
                            elapsedSeconds: null,
                          }
                        : {})),
                  });
                })(formEvent);
              } else formEvent.preventDefault();
            }}
          >
            <Modal.Body className="flex flex-col gap-8">
              <TrainingMeta
                event={event}
                showName={mode === "schedule"}
                showSchedule={mode !== "schedule"}
              />
              {mode === "result" && event.exercise && (
                <>
                  {event.exercise.procedure?.trim() && (
                    <ExerciseProcedure text={event.exercise.procedure} />
                  )}
                  <ExerciseSteps
                    steps={event.exercise.steps}
                    checkedIds={checkedSteps[checklistKey] ?? []}
                    isDisabled={busy}
                    onCheck={
                      // Without the user the checks would land under a key
                      // that is never read again.
                      user && !completed && !overdue
                        ? (id, checked) =>
                            setCheckedSteps((current) => {
                              const ids = new Set(current[checklistKey] ?? []);
                              if (checked) ids.add(id);
                              else ids.delete(id);
                              return withCheckedSteps(
                                current,
                                checklistKey,
                                (event.exercise?.steps ?? []).map(
                                  (step) => step.id,
                                ),
                                ids,
                              );
                            })
                        : undefined
                    }
                  />
                </>
              )}
              {mode === "result" &&
                event.exercise &&
                (!completed || measurement) && (
                  <section
                    className="flex flex-col gap-2"
                    aria-label={t(($) => $.clicker.result)}
                  >
                    {measurement ? (
                      <>
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="font-medium tracking-tight">
                            {t(($) => $.clicker.result)}
                          </h3>
                          {/* A completed training only shows its measurement. */}
                          {!completed && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              isDisabled={busy || clickerBlocked}
                              onPress={startClicker}
                            >
                              <Play className="size-4" aria-hidden="true" />
                              {t(($) => $.clicker.restart)}
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            isDisabled={busy}
                            aria-label={t(($) => $.clicker.deleteResult)}
                            onPress={() => {
                              const previous = measurement;
                              const review =
                                activeClicker?.event.id === event.id &&
                                activeClicker.view === "review"
                                  ? activeClicker
                                  : null;
                              // Keep focus inside the modal before its focused
                              // delete control is removed from the document.
                              closeButtonRef.current?.focus();
                              setMeasurement(null);
                              toast.success(
                                t(($) => $.clicker.resultDeleted),
                                {
                                  actionProps: {
                                    children: t(($) => $.training.undo),
                                    variant: "ghost",
                                    onPress: () => {
                                      setMeasurement(previous);
                                      // Closing after the delete discarded the
                                      // clicker session; bring its review back.
                                      if (review) {
                                        setActiveClicker(
                                          (current) =>
                                            current ?? {
                                              ...review,
                                              resultDraft: result.getValues(),
                                            },
                                        );
                                      }
                                    },
                                  },
                                },
                              );
                            }}
                          >
                            <TrashBin className="size-4" aria-hidden="true" />
                          </Button>
                        </div>
                        <div className="flex flex-wrap gap-8">
                          <DogStat
                            icon={CircleCheck}
                            tone="success"
                            value={t(($) => $.clicker.counts, {
                              successful: measurement.successfulAttempts,
                              total: measurement.totalAttempts,
                            })}
                            label={t(($) => $.clicker.successfulAttempts)}
                          />
                          <DogStat
                            icon={Stopwatch}
                            value={formatTimer(measurement.elapsedSeconds)}
                            label={t(($) => $.clicker.time)}
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full self-start sm:w-auto"
                          isDisabled={busy || clickerBlocked}
                          onPress={startClicker}
                        >
                          <Play className="size-4" aria-hidden="true" />
                          {t(($) => $.clicker.start)}
                        </Button>
                        <p className="text-sm">
                          {clickerBlocked
                            ? t(($) => $.clicker.alreadyRunning, {
                                exercise: activeClicker?.event.exercise?.name,
                                dog: activeClicker?.event.dog.name,
                              })
                            : t(($) => $.clicker.startDescription)}
                        </p>
                      </>
                    )}
                  </section>
                )}
              {mode === "schedule" ? (
                <div className="flex flex-col gap-5">
                  <ScheduleFields
                    control={schedule.control}
                    index={0}
                    isDisabled={busy}
                    minDate={format(today, "yyyy-MM-dd")}
                  />
                  <RepeatFields
                    control={schedule.control}
                    index={0}
                    isDisabled={busy}
                    summary={
                      impact ??
                      (event.series && !ruleChanged
                        ? t(($) => $.recurrence.summary, {
                            count:
                              event.seriesRemainingCount ?? occurrences.length,
                            last: new Intl.DateTimeFormat(
                              i18n.resolvedLanguage ?? "cs",
                              {
                                weekday: "short",
                                day: "numeric",
                                month: "numeric",
                              },
                            ).format(
                              parseISO(
                                event.seriesLastAt ?? event.series.until,
                              ),
                            ),
                          })
                        : undefined)
                    }
                    firstOccurrence={!event.seriesId}
                  />
                  {event.seriesId && !row.repeat && (
                    <Alert status="warning">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Title>
                          {t(($) => $.recurrence.stopWarning)}
                        </Alert.Title>
                      </Alert.Content>
                    </Alert>
                  )}
                </div>
              ) : (
                event.exercise && (
                  <>
                    <Controller
                      control={result.control}
                      name="rating"
                      render={({ field, fieldState }) => (
                        <RadioGroup
                          isRequired
                          isDisabled={busy}
                          isInvalid={fieldState.invalid}
                          name={field.name}
                          value={String(field.value)}
                          onChange={(value) => field.onChange(Number(value))}
                          onBlur={field.onBlur}
                          orientation="horizontal"
                          // Label above the stars, as in Figma; the horizontal
                          // orientation still drives arrow-key navigation.
                          className="flex-col gap-2"
                        >
                          <Label>{t(($) => $.training.rating)}</Label>
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((value) => {
                              const Icon =
                                value <= field.value ? StarFill : Star;
                              return (
                                <Radio
                                  key={value}
                                  value={String(value)}
                                  aria-label={t(($) => $.training.star, {
                                    count: value,
                                  })}
                                >
                                  <Radio.Content>
                                    <Radio.Control className="sr-only">
                                      <Radio.Indicator />
                                    </Radio.Control>
                                    {/* Switching Star ↔ StarFill remounts the
                                      icon, so only stars that just changed
                                      animate: filled ones pop left to right,
                                      emptied ones deflate right to left. */}
                                    <Icon
                                      className={
                                        value <= field.value
                                          ? "size-6 animate-pop text-warning stagger-delay"
                                          : value <= fillFrom
                                            ? "size-6 animate-unpop text-muted stagger-delay"
                                            : "size-6 text-muted"
                                      }
                                      style={
                                        {
                                          "--i":
                                            value <= field.value
                                              ? Math.max(
                                                  0,
                                                  value - fillFrom - 1,
                                                )
                                              : fillFrom - value,
                                        } as CSSProperties
                                      }
                                      aria-hidden="true"
                                    />
                                  </Radio.Content>
                                </Radio>
                              );
                            })}
                          </div>
                          <FieldError>
                            {fieldState.error &&
                              translateMessage(t, fieldState.error.message!)}
                          </FieldError>
                        </RadioGroup>
                      )}
                    />
                    {/* The Plus offer opens over this dialog, so the draft stays. */}
                    <ExerciseVideos
                      dogId={event.dogId}
                      key={event.id}
                      sessionId={event.id}
                      tileHasVideo={event.hasVideo}
                      isDisabled={actions.isPending}
                      onBusyChange={setVideosBusy}
                    />
                    <Controller
                      control={result.control}
                      name="note"
                      render={({ field, fieldState }) => (
                        <TextField
                          isDisabled={busy}
                          isInvalid={fieldState.invalid}
                          name={field.name}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                        >
                          <Label>{t(($) => $.training.note)}</Label>
                          <TextArea
                            ref={field.ref}
                            rows={4}
                            placeholder={t(($) => $.training.notePlaceholder)}
                          />
                          <FieldError>
                            {fieldState.error &&
                              translateMessage(t, fieldState.error.message!)}
                          </FieldError>
                        </TextField>
                      )}
                    />
                  </>
                )
              )}
              {actions.isError && (
                <p role="alert" className="text-sm text-danger-soft-foreground">
                  {mode === "schedule" &&
                  isDuplicateDayError(actions.reschedule.error)
                    ? t(($) => $.training.duplicateDay)
                    : t(($) => $.training.error)}
                </p>
              )}
            </Modal.Body>
            <Modal.Footer className="flex-wrap">
              {lesson && completed && mode === "result" ? (
                // Figma L9: a completed lesson has nothing left to save.
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-auto sm:flex-none"
                  onPress={closeDialog}
                >
                  {t(($) => $.training.close)}
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-auto sm:flex-none"
                    isDisabled={busy}
                    onPress={() => {
                      if (mode === "result") closeDialog();
                      else {
                        actions.reset();
                        setMode("result");
                      }
                    }}
                  >
                    {mode === "result"
                      ? t(($) => $.training.cancel)
                      : t(($) => $.training.back)}
                  </Button>
                  <Button
                    type="submit"
                    className="flex-auto sm:flex-none"
                    isPending={actions.isPending}
                    isDisabled={
                      busy || (mode === "result" && !lesson && !rating)
                    }
                  >
                    {mode === "schedule"
                      ? ruleChanged && row.repeat
                        ? t(($) => $.recurrence.save, {
                            count: occurrences.length,
                          })
                        : t(($) => $.recurrence.saveSingle)
                      : completed
                        ? t(($) => $.training.save)
                        : t(($) => $.training.complete)}
                  </Button>
                </>
              )}
            </Modal.Footer>
          </Form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function EventScopeDialog({
  event,
  kind,
  time,
  scope,
  onScopeChange,
  busy,
  error,
  onBack,
  onClose,
  onConfirm,
}: {
  event: ScheduledEvent;
  kind: "delete" | "schedule";
  time: string;
  scope: "single" | "following";
  onScopeChange: (scope: "single" | "following") => void;
  busy: boolean;
  error: boolean;
  onBack: () => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const deleting = kind === "delete";
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={!busy}
      isKeyboardDismissDisabled={busy}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog className="bg-background sm:max-w-160">
          <Modal.CloseTrigger
            isDisabled={busy}
            aria-label={t(($) => $.training.close)}
          />
          <Modal.Header>
            <Modal.Heading
              className={
                deleting ? undefined : "text-2xl font-semibold tracking-tight"
              }
            >
              {deleting
                ? t(($) => $.recurrence.deleteTitle)
                : t(($) => $.recurrence.changeTitle)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-6">
            <TrainingMeta event={event} showName />
            <RadioGroup
              aria-label={
                deleting
                  ? t(($) => $.recurrence.deleteTitle)
                  : t(($) => $.recurrence.changeTitle)
              }
              value={scope}
              onChange={(value) =>
                onScopeChange(value as "single" | "following")
              }
              isDisabled={busy}
            >
              <Radio value="single">
                <Radio.Content>
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Label>{t(($) => $.recurrence.onlyThis)}</Label>
                </Radio.Content>
              </Radio>
              {!event.completedAt && (
                <Radio value="following">
                  <Radio.Content>
                    <Radio.Control>
                      <Radio.Indicator />
                    </Radio.Control>
                    <Label>{t(($) => $.recurrence.thisAndFollowing)}</Label>
                  </Radio.Content>
                </Radio>
              )}
            </RadioGroup>
            {scope === "following" && (
              <Alert role="alert" status={deleting ? "warning" : "accent"}>
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    {t(($) => $.recurrence.followingCount, {
                      count: event.seriesRemainingCount ?? 1,
                    })}
                  </Alert.Title>
                  <Alert.Description>
                    {deleting
                      ? t(($) => $.recurrence.deleteWarning)
                      : t(($) => $.recurrence.changeWarning, { time })}
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}
            {error && (
              <p role="alert" className="text-sm text-danger-soft-foreground">
                {t(($) => $.training.error)}
              </p>
            )}
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              className="flex-auto sm:flex-none"
              isDisabled={busy}
              onPress={onBack}
            >
              {t(($) => $.training.back)}
            </Button>
            <Button
              variant={deleting ? "danger" : "primary"}
              className="flex-auto sm:flex-none"
              isPending={busy}
              isDisabled={busy}
              onPress={onConfirm}
            >
              {deleting
                ? t(($) => $.training.delete)
                : t(($) => $.recurrence.saveSingle)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
