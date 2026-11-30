import { useState } from "react";

/**
 * True after `value` changes to `target` while shown, so a celebration plays
 * only for a change seen on screen, never for items that load already done.
 */
export function useJustChanged<T>(value: T, target: T) {
  const [shown, setShown] = useState(value);
  const [just, setJust] = useState(false);
  if (value !== shown) {
    setShown(value);
    setJust(value === target);
  }
  return just;
}
