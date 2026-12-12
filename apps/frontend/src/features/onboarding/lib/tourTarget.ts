import type { useTour } from "@/entities/onboarding/hooks/useTour";
import { STEPS } from "@/entities/onboarding/lib/steps";

export function tourTarget(
  tour: ReturnType<typeof useTour>,
  pathname: string,
  installGuide: boolean,
  isMobile: boolean,
  menuOpen: boolean,
) {
  // The app's own pages only (not sign-in or the landing page).
  const appPage = /^\/(overview|calendar|disciplines|dogs)(\/|$)/.test(
    pathname,
  );
  const step = appPage
    ? (tour.step ?? (installGuide ? "install" : null))
    : null;
  const config = step ? STEPS[step] : null;
  // On phones a sidebar target is reached through the ☰ menu first (O2b).
  const viaMenu = isMobile && !!config?.inMenu && !menuOpen;
  // An own discipline (O5 "Vlastní disciplína") opens empty on its detail:
  // step 3 goes on there until it has a goal with an exercise. Only the
  // discipline just assigned: the tour's goal and exercise counts are its own.
  const ownDiscipline =
    step === "assignDiscipline" &&
    !!tour.data?.disciplineId &&
    pathname.endsWith(`/disciplines/${tour.data.disciplineId}`);
  const target = viaMenu
    ? "menu"
    : ownDiscipline
      ? tour.data?.hasGoal
        ? "add-exercise"
        : "add-goal"
      : step === "event"
        ? null
        : (config?.target ?? null);
  // Step 6 waits for the planned exercise's id (it's refetched after saving).
  const selector =
    step === "event"
      ? `[data-event-id="${tour.data?.eventId ?? "pending"}"]`
      : target && `[data-tour="${target}"]`;
  return { step, config, ownDiscipline, viaMenu, target, selector };
}

export function dogIdFromTourPath(pathname: string) {
  // A dog page stays as it is: right after adding a dog, the tour's dog is
  // still being refetched, while the page already shows the new one.
  return /^\/dogs\/(?!archive(?:\/|$))([^/]+)/.exec(pathname)?.[1];
}
