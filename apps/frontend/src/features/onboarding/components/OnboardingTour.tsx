import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import { homeScreenBrowser } from "@/entities/onboarding/lib/install";
import { cn, transitionName } from "@/lib/utils";

import { useOnboardingTour } from "@/features/onboarding/hooks/useOnboardingTour";
import { tourBubble } from "@/features/onboarding/lib/tourBubble";
import {
  grow,
  place,
  positionTourBubble,
  RING,
  type TourView,
} from "@/features/onboarding/lib/tourSpotlight";

import { TourLayer } from "./TourLayer";

/**
 * The first-login tour (#72, Figma "Přehled · Onboarding (průvodce)"): the
 * screen dims, the next thing to use is highlighted and a Coach Mark explains
 * it. Action steps wait for the user to use the highlighted element.
 */
export function OnboardingTour() {
  const { t } = useTranslation();
  const state = useOnboardingTour();
  const {
    step,
    config,
    box,
    viewport,
    target,
    waiting,
    glideDone,
    modalOpen,
    clipPath,
  } = state;
  const anchorRef = useRef<HTMLDivElement>(null);
  // The Coach Mark on screen. Between steps it animates out with its own
  // text before the next one comes in; when the tour ends, the dimming fades.
  const [shown, setShown] = useState<TourView | null>(null);
  // Not measured yet: a hole at 0,0 would grow out of the corner.
  if (step && viewport.width === 0) return null;
  if (!step || !config) {
    if (!shown) return null;
    // The tour has ended: the same dimming and bubble fade out, then go.
    return createPortal(
      <TourLayer
        overlayClassName="pointer-events-none fixed inset-0 z-100001 animate-undim bg-backdrop"
        clipPath={shown.clipPath}
        // Also fires for a zero-length animation (reduced motion).
        onOverlayAnimationEnd={() => setShown(null)}
        anchorRef={anchorRef}
        anchorStyle={shown.anchor}
        popover={shown}
        isOpen={false}
      />,
      document.body,
    );
  }
  const browser = homeScreenBrowser();
  const bubble = tourBubble({ ...state, step, config, browser, t });
  const view = positionTourBubble({ ...state, step, config, browser, bubble });
  const { anchor } = view;
  if (
    !waiting &&
    (shown?.key !== view.key ||
      shown.bubble.title !== view.bubble.title ||
      shown.bubble.label !== view.bubble.label ||
      shown.clipPath !== view.clipPath)
  ) {
    setShown(view);
  }
  // While the next step's target settles, the last bubble animates out.
  const popover = waiting ? shown : view;

  return createPortal(
    <TourLayer
      overlayClassName={cn(
        "fixed inset-0 animate-dim touch-none bg-backdrop",
        !glideDone && "tour-hole",
        // Under an open dialog, above everything (the phone menu) otherwise.
        modalOpen ? "z-99999" : "z-100001",
      )}
      clipPath={clipPath}
      ring={
        box &&
        !waiting && (
          <div
            // Each new target gets its ring settling onto it.
            key={`${step}-${target}`}
            aria-hidden="true"
            className="pointer-events-none fixed z-100001 animate-spotlight rounded-xl border-2 border-accent"
            style={{
              ...place(grow(box, RING)),
              ...transitionName("tour-ring"),
            }}
          />
        )
      }
      anchorRef={anchorRef}
      anchorStyle={popover?.anchor ?? anchor}
      popover={popover}
      isOpen={!waiting}
    />,
    document.body,
  );
}
