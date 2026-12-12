import { type ComponentProps, useContext } from "react";
import { m, PresenceContext } from "motion/react";

import { enterTransition, motionEase, motionSeconds } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Item of a PresenceList; items added later fade in. */
export function PresenceItem({
  className,
  ...props
}: ComponentProps<typeof m.li>) {
  // The list's first items enter by `stagger`; on later ones its CSS animation
  // would delay and override Motion's fade.
  const isFirstRender = useContext(PresenceContext)?.initial === false;
  return (
    <m.li
      layout="position"
      className={cn(!isFirstRender && "animate-none!", className)}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{
        opacity: 0,
        scale: 0.92,
        transition: {
          duration: motionSeconds("--motion-fast"),
          ease: motionEase("--ease-exit"),
        },
      }}
      transition={enterTransition()}
      {...props}
    />
  );
}
