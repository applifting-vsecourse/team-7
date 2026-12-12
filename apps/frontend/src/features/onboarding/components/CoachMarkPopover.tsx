import type { RefObject } from "react";
import { Popover } from "@heroui/react";

import { cn, transitionName } from "@/lib/utils";

import type { TourView } from "@/features/onboarding/lib/tourSpotlight";

import { CoachMark } from "./CoachMark";

// React Aria puts its overlays (the mobile menu drawer, popovers) at z-index
// 100000; the spotlight must cover an open menu and the bubble sits above it.
// Named for view transitions too: elements the app names (the active menu
// link, the calendar period) are drawn above the page while a page or week
// changes, so the tour's own layers need names to stay on top of them.
const BUBBLE_LAYER = { zIndex: 100002, ...transitionName("tour-bubble") };

export function CoachMarkPopover({
  view,
  isOpen,
  triggerRef,
}: {
  view: TourView;
  isOpen: boolean;
  triggerRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    // The root supplies the kit's popover classes (surface, padding, arrow);
    // closing it plays the kit's exit animation.
    <Popover isOpen={isOpen}>
      <Popover.Content
        triggerRef={triggerRef}
        isOpen={isOpen}
        isNonModal
        style={BUBBLE_LAYER}
        placement={view.placement}
        shouldFlip={!view.centred}
        offset={view.centred && !view.bottom ? 0 : 12}
        className={cn(
          "coach-mark w-coach-mark max-w-[calc(100vw-2rem)]",
          view.centred && !view.bottom && "-translate-y-1/2",
        )}
      >
        {view.arrow && <Popover.Arrow />}
        <CoachMark {...view.bubble} />
      </Popover.Content>
    </Popover>
  );
}
