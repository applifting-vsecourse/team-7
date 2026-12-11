import { type ComponentProps } from "react";
import { m } from "motion/react";

import { enterTransition } from "@/lib/motion";

/** Section that slides to its new place when content above it changes height. */
export function PresenceSection(props: ComponentProps<typeof m.section>) {
  return (
    <m.section layout="position" transition={enterTransition()} {...props} />
  );
}
