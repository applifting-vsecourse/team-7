import type { CSSProperties, ReactNode } from "react";
import type { PopoverContentProps } from "@heroui/react";

import type { homeScreenBrowser } from "@/entities/onboarding/lib/install";
import type { Step, StepId } from "@/entities/onboarding/lib/steps";

import type { Box } from "@/features/onboarding/hooks/useTargetBox";

// Figma spotlight: the hole leaves 4px around the target, the accent ring
// sits 2px further out.
const HOLE = 4;
export const RING = 6;

export const grow = (box: Box, by: number): Box => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + by * 2,
  height: box.height + by * 2,
});
export const place = (box: Box) => ({
  left: box.x,
  top: box.y,
  width: box.width,
  height: box.height,
});

/** The backdrop with a rounded hole: clicks outside it do nothing. */
function holePath({ x, y, width: w, height: h }: Box, vw: number, vh: number) {
  // Same commands for every hole (even a closed one) so it can glide.
  const r = Math.min(10, w / 2, h / 2);
  return `path(evenodd, "M0 0H${vw}V${vh}H0Z M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z")`;
}

/** What a Coach Mark shows and where; kept so the last one can animate out. */
export type TourView = {
  key: string;
  bubble: TourBubble;
  anchor: CSSProperties;
  placement: PopoverContentProps["placement"];
  centred: boolean;
  bottom: boolean;
  arrow: boolean;
  clipPath: string;
};

export type TourBubble = {
  label: string;
  title: string;
  body: ReactNode;
  onClose: () => void;
  footer: ReactNode;
};

type Viewport = { width: number; height: number };

export function spotlightPath(
  live: Box | null,
  last: Box | null,
  viewport: Viewport,
) {
  const centre = last
    ? { x: last.x + last.width / 2, y: last.y + last.height / 2 }
    : { x: viewport.width / 2, y: viewport.height / 2 };
  const hole = live
    ? grow(live, HOLE)
    : { x: centre.x, y: centre.y, width: 0, height: 0 };
  return holePath(hole, viewport.width, viewport.height);
}

type ViewOptions = {
  step: StepId;
  target: string | null;
  config: Step;
  viewport: Viewport;
  anchorBox: Box | null;
  isMobile: boolean;
  ownDiscipline: boolean;
  browser: ReturnType<typeof homeScreenBrowser>;
  clipPath: string;
  bubble: TourBubble;
};

export function positionTourBubble({
  step,
  target,
  config,
  viewport,
  anchorBox,
  isMobile,
  ownDiscipline,
  browser,
  clipPath,
  bubble,
}: ViewOptions): TourView {
  // O3 highlights the whole page; its bubble sits in the middle (Placement None).
  const centred = !anchorBox || step === "dogProfile";
  // Bottom bubble (O10/O11). The arrow points down only where the button sits
  // at the bottom centre: Safari's Share, Edge's ⋯. Chrome's is at the top.
  const bottom = step === "install";
  const placement: PopoverContentProps["placement"] = bottom
    ? "top"
    : centred
      ? "bottom"
      : ownDiscipline
        ? target === "add-goal"
          ? "bottom end"
          : "bottom"
        : (isMobile && config.mobilePlacement) || config.placement;
  const anchor = bottom
    ? {
        left: viewport.width / 2,
        top: viewport.height - 16,
        width: 0,
        height: 0,
      }
    : centred
      ? {
          left: viewport.width / 2,
          top: viewport.height / 2,
          width: 0,
          height: 0,
        }
      : place(grow(anchorBox, HOLE));
  return {
    // Re-placed only when the target has settled elsewhere (see
    // useTargetBox); the spotlight follows it on every frame.
    key: `${step}-${target}-${anchor.left}-${anchor.top}-${anchor.width}`,
    bubble,
    anchor,
    placement,
    centred,
    bottom,
    arrow:
      !centred ||
      (bottom &&
        (browser === "safari" || browser?.startsWith("edge") === true)),
    clipPath,
  };
}
