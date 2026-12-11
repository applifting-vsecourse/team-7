import type { CSSProperties, ReactNode, RefObject } from "react";

import { transitionName } from "@/lib/utils";

import type { TourView } from "@/features/onboarding/lib/tourSpotlight";

import { CoachMarkPopover } from "./CoachMarkPopover";
/**
 * The dimming with its hole, the ring and the bubble. Both a running and an
 * ending tour render through it, so the same elements animate out.
 */
export function TourLayer({
  overlayClassName,
  clipPath,
  onOverlayAnimationEnd,
  ring,
  anchorRef,
  anchorStyle,
  popover,
  isOpen,
}: {
  overlayClassName: string;
  clipPath: string;
  onOverlayAnimationEnd?: () => void;
  ring?: ReactNode;
  anchorRef: RefObject<HTMLDivElement | null>;
  anchorStyle: CSSProperties;
  popover: TourView | null;
  isOpen: boolean;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className={overlayClassName}
        style={{ clipPath, ...transitionName("tour-dim") }}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) onOverlayAnimationEnd?.();
        }}
      />
      {ring}
      <div
        ref={anchorRef}
        aria-hidden="true"
        className="pointer-events-none fixed"
        style={anchorStyle}
      />
      {popover && (
        <CoachMarkPopover
          key={popover.key}
          view={popover}
          isOpen={isOpen}
          triggerRef={anchorRef}
        />
      )}
    </>
  );
}
