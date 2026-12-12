import { useEffect, useEffectEvent } from "react";
import { toast } from "@heroui/react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { format, isSameWeek, parseISO } from "date-fns";
import { useAtom } from "jotai";

import { ROUTES } from "@/app/routes";
import { selectedDogIdsAtom } from "@/entities/dog/atoms/selectedDogIdsAtom";
import type { useTour } from "@/entities/onboarding/hooks/useTour";
import { STEPS, type Step } from "@/entities/onboarding/lib/steps";

type Options = {
  tour: ReturnType<typeof useTour>;
  pathname: string;
  config: Step | null;
  pageDogId?: string;
  ownDiscipline: boolean;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
};

export function useTourProgress({
  tour,
  pathname,
  config,
  pageDogId,
  ownDiscipline,
  menuOpen,
  setMenuOpen,
}: Options) {
  const search = useRouterState({
    select: (s) => s.location.search as { view?: string; date?: string },
  });
  const navigate = useNavigate();
  const dogId = tour.data?.dogId;
  const page =
    config?.page === "calendar"
      ? ROUTES.calendar
      : config?.page === "dog" && dogId && !pageDogId
        ? `/dogs/${dogId}`
        : null;

  // Step 6 highlights the planned exercise, which may be in another week:
  // the calendar moves to that week (week view) so its tile is on screen.
  const eventDate =
    tour.step === "event" && tour.data?.eventStartsAt
      ? format(parseISO(tour.data.eventStartsAt), "yyyy-MM-dd")
      : null;
  useEffect(() => {
    if (!eventDate || pathname !== ROUTES.calendar) return;
    const shown = search.date ? parseISO(search.date) : new Date();
    if (
      (search.view ?? "week") === "week" &&
      isSameWeek(shown, parseISO(eventDate), { weekStartsOn: 1 })
    ) {
      return;
    }
    void navigate({
      to: ROUTES.calendar,
      search: (prev) => ({ ...prev, view: "week", date: eventDate }),
      replace: true,
      // The calendar's own week slide, calmer for a move the user didn't make.
      viewTransition: {
        types: [
          eventDate < format(shown, "yyyy-MM-dd") ? "back" : "forward",
          "tour",
        ],
      },
    });
  }, [eventDate, pathname, search.view, search.date, navigate]);

  // The tour's dog must not be filtered out of the calendar it plans in.
  const [selectedDogs, setSelectedDogs] = useAtom(selectedDogIdsAtom);
  useEffect(() => {
    const planning =
      tour.step === "schedule" ||
      tour.step === "event" ||
      tour.step === "views";
    if (planning && dogId && selectedDogs && !selectedDogs.includes(dogId)) {
      setSelectedDogs([...selectedDogs, dogId]);
    }
  }, [tour.step, dogId, selectedDogs, setSelectedDogs]);

  // Info and action steps happen on their own page; resuming opens it.
  useEffect(() => {
    if (!tour.step || !page || tour.isFetching || pathname === page) return;
    void navigate(
      page === ROUTES.calendar
        ? { to: ROUTES.calendar }
        : { to: ROUTES.dog, params: { dogId: dogId! } },
    );
  }, [tour.step, page, pathname, tour.isFetching, navigate, dogId]);

  // The phone menu stays open after its action (e.g. adding a dog from it);
  // a step whose target is on the page closes it so it doesn't cover it.
  useEffect(() => {
    if (tour.step && !STEPS[tour.step].inMenu && menuOpen) setMenuOpen(false);
  }, [tour.step, menuOpen, setMenuOpen]);

  // The effects below move the tour only when what they watch changes: the
  // `tour` object is new on every render and would send the same move again.
  const next = useEffectEvent(() => tour.next());
  const finish = useEffectEvent(() => tour.finish());

  // The own discipline's first exercise completes step 3.
  const ownDone = ownDiscipline && !!tour.data?.hasExercise;
  useEffect(() => {
    if (ownDone) next();
  }, [ownDone]);

  // Resumed on a device without that step (install is phone-only).
  const unavailable =
    !!tour.step && tour.step !== "welcome" && !tour.steps.includes(tour.step);
  useEffect(() => {
    if (unavailable) finish();
  }, [unavailable]);

  // "Open the calendar" is done once the calendar is open.
  const calendarOpened =
    tour.step === "openCalendar" && pathname === ROUTES.calendar;
  useEffect(() => {
    if (calendarOpened) next();
  }, [calendarOpened]);

  // The next step confirms an action instead of a success toast (spec);
  // errors still show.
  useEffect(() => {
    if (!tour.step) return;
    const queue = toast.getQueue();
    const clear = () => {
      for (const item of queue.visibleToasts) {
        if (item.content.variant === "success") toast.close(item.key);
      }
    };
    clear();
    return queue.subscribe(clear);
  }, [tour.step]);
}
