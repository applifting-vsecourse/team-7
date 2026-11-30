import type { CSSProperties } from "react";

/**
 * One-shot confetti from the centre of its `relative` parent (the `burst`
 * utility). Mount it, or change its `key`, when the moment happens on screen.
 */
export function Burst() {
  return (
    <span aria-hidden="true" className="burst">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} style={{ "--i": i } as CSSProperties} />
      ))}
    </span>
  );
}
