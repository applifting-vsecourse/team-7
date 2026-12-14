import { useEffect, useEffectEvent, useState } from "react";
import { toast } from "@heroui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAtom } from "jotai";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import {
  clickerAtom,
  type Measurement,
} from "@/entities/clicker/atoms/clickerAtom";
import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  eventMeasurement,
  measurementAttempts,
} from "@/features/events/lib/scheduledEvent";
import {
  eventResultSchema,
  type EventResultValues,
} from "@/features/events/schemas/eventResultSchema";

import { useResultDraft } from "./useResultDraft";

export function useScheduledExerciseResult(
  event: ScheduledEvent,
  initialMeasurement?: Measurement,
) {
  const { t } = useTranslation();
  const { user } = useSession();
  const [activeClicker, setActiveClicker] = useAtom(clickerAtom);
  const draft = useResultDraft(event);
  const [measurement, setMeasurement] = useState(
    () => initialMeasurement ?? eventMeasurement(event),
  );
  const session = activeClicker?.event.id === event.id ? activeClicker : null;
  const review = session?.view === "review" ? session : null;
  const clickerBlocked = Boolean(activeClicker && !review);
  const form = useForm<EventResultValues>({
    resolver: zodResolver(eventResultSchema),
    defaultValues: (initialMeasurement && session?.resultDraft) ||
      draft.values || {
        rating: event.rating ?? 0,
        note: event.note ?? "",
      },
  });
  const rating = useWatch({ control: form.control, name: "rating" });
  // Esc, back navigation or starting the clicker: whatever unmounts the dialog keeps the draft.
  const keepDraft = useEffectEvent(() => draft.keep(form.getValues()));
  useEffect(() => () => keepDraft(), []);

  // Stars that change animate one after another, counted from the previous rating.
  const [shownRating, setShownRating] = useState(rating);
  const [fillFrom, setFillFrom] = useState(0);
  if (rating !== shownRating) {
    setFillFrom(shownRating);
    setShownRating(rating);
  }

  const syncClickerReview = () => {
    const resultDraft = form.getValues();
    // Closing a review after deleting its attempts discards the clicker session.
    const discardClicker = Boolean(initialMeasurement) && !measurement;
    setActiveClicker((current) => {
      if (current?.event.id !== event.id || current.view !== "review") {
        return current;
      }
      return discardClicker ? null : { ...current, resultDraft };
    });
  };

  const showDeletedToast = (undo: () => void) => {
    toast.success(
      t(($) => $.clicker.resultDeleted),
      {
        actionProps: {
          children: t(($) => $.training.undo),
          variant: "ghost",
          onPress: undo,
        },
      },
    );
  };

  const startClicker = (onStarted: () => void) => {
    if (!user || clickerBlocked || !event.exercise) return;
    setActiveClicker({
      event,
      userId: user.id,
      startedAt: Date.now(),
      attempts: [],
      view: "full",
      resultDraft: form.getValues(),
    });
    if (measurement) {
      showDeletedToast(() =>
        setActiveClicker((current) =>
          current && current.event.id !== event.id
            ? current
            : {
                event,
                userId: user.id,
                startedAt: Date.now() - measurement.elapsedSeconds * 1000,
                attempts: measurementAttempts(measurement),
                elapsedSeconds: measurement.elapsedSeconds,
                view: "review",
                resultDraft: form.getValues(),
              },
        ),
      );
    }
    onStarted();
  };

  const removeMeasurement = () => {
    setMeasurement(null);
    showDeletedToast(() => {
      setMeasurement(measurement);
      // Restore the review if closing the dialog discarded it.
      if (review) {
        setActiveClicker(
          (current) => current ?? { ...review, resultDraft: form.getValues() },
        );
      }
    });
  };

  return {
    form,
    rating,
    fillFrom,
    measurement,
    activeClicker,
    clickerBlocked,
    syncClickerReview,
    discardDraft: draft.discard,
    startClicker,
    removeMeasurement,
  };
}
