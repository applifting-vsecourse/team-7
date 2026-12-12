import { useEffect, useState } from "react";

import { motionSeconds } from "@/lib/motion";

import { spotlightPath } from "@/features/onboarding/lib/tourSpotlight";

import { useTargetBox } from "./useTargetBox";

export function useTourSpotlight(selector: string | null, enabled: boolean) {
  const {
    box,
    anchor: anchorBox,
    last,
    settled,
    missing,
    modalOpen,
    viewport,
  } = useTargetBox(selector, enabled);
  // A new step's hole glides (CSS transition) from the old target to where
  // the new one comes to rest after scrolling into view. Once it's there the
  // hole follows the target on every frame, so it never trails a scroll.
  const [glide, setGlide] = useState({ selector, done: false });
  if (glide.selector !== selector) setGlide({ selector, done: false });
  const glideDone = glide.selector === selector && glide.done;
  useEffect(() => {
    if (!anchorBox || glideDone) return;
    const timer = setTimeout(
      () =>
        setGlide((current) =>
          current.selector === selector ? { selector, done: true } : current,
        ),
      motionSeconds("--motion-tour") * 1000,
    );
    return () => clearTimeout(timer);
  }, [anchorBox, glideDone, selector]);
  // The dimming stays on screen the whole time (taking it away between steps
  // made the screen blink). Only the bubble and ring wait: for a dialog the
  // action opened, and for the next target unless it has gone missing.
  // One thing at a time: the last bubble leaves while the hole glides to the
  // next target, and only once it's there do the ring and bubble come in.
  const waiting = modalOpen || (!!selector && !missing && !glideDone);
  // Between steps the hole stays on the last target until the next one shows,
  // then glides there; without a target it closes into a point.
  const live =
    !selector || missing
      ? null
      : glideDone
        ? (box ?? last)
        : (anchorBox ?? settled ?? box);
  return {
    box,
    anchorBox,
    viewport,
    modalOpen,
    glideDone,
    waiting,
    clipPath: spotlightPath(live, last, viewport),
  };
}
