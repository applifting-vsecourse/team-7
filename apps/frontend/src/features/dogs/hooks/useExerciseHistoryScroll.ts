import { useLayoutEffect, useRef } from "react";

export function useExerciseHistoryScroll(historyLength: number) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scroller.current) {
      scroller.current.scrollLeft = scroller.current.scrollWidth;
    }
  }, [historyLength]);
  return scroller;
}
