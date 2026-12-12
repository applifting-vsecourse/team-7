import { useEffect } from "react";
import { useMediaQuery } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useAtom } from "jotai";

import { mobileSidebarOpenAtom } from "@/app/atoms/mobileSidebarOpenAtom";
import { dogsQueryOptions } from "@/entities/dog/api/dogsQueryOptions";
import { useTour } from "@/entities/onboarding/hooks/useTour";

import { useSession } from "@/features/auth/hooks/useSession";
import { installGuideOpenAtom } from "@/features/onboarding/atoms/installGuideOpenAtom";
import {
  dogIdFromTourPath,
  tourTarget,
} from "@/features/onboarding/lib/tourTarget";

import { useTourProgress } from "./useTourProgress";
import { useTourSpotlight } from "./useTourSpotlight";

export function useOnboardingTour() {
  const tour = useTour();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [menuOpen, setMenuOpen] = useAtom(mobileSidebarOpenAtom);
  const [installGuide, setInstallGuide] = useAtom(installGuideOpenAtom);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useSession();
  const dogs = useQuery(dogsQueryOptions(user?.id));
  const target = tourTarget(tour, pathname, installGuide, isMobile, menuOpen);
  const { step, config, ownDiscipline, selector } = target;
  const spotlight = useTourSpotlight(selector, Boolean(step));
  const { modalOpen } = spotlight;
  const pageDogId = dogIdFromTourPath(pathname);
  const dogId = tour.data?.dogId;
  useTourProgress({
    tour,
    pathname,
    config,
    pageDogId,
    ownDiscipline,
    menuOpen,
    setMenuOpen,
  });
  // The tour has its own install step: the user menu's guide (O13) only
  // shows outside it, and isn't left pending for after it.
  useEffect(() => {
    if (tour.step && installGuide) setInstallGuide(false);
  }, [tour.step, installGuide, setInstallGuide]);

  const closeInstall = () => {
    if (tour.step) tour.finish();
    setInstallGuide(false);
  };
  const leave = step === "install" ? closeInstall : tour.leave;

  useEffect(() => {
    if (!step || modalOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
    };
    // Capture: the popover handles Escape itself and stops it.
    addEventListener("keydown", onKey, true);
    return () => removeEventListener("keydown", onKey, true);
  }, [step, modalOpen, leave]);
  const dogName =
    dogs.data?.find((dog) => dog.id === (pageDogId ?? dogId))?.name ?? "";
  return {
    ...target,
    ...spotlight,
    tour,
    isMobile,
    leave,
    closeInstall,
    dogName,
  };
}
