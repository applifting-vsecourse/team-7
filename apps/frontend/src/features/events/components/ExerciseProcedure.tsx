import { useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

/**
 * The exercise's free-text procedure, kept as written (line breaks included).
 * A long one starts clamped to a few lines with a toggle to read it all; the
 * toggle only appears when the text actually overflows the clamp.
 */
export function ExerciseProcedure({ text }: { text: string }) {
  const { t } = useTranslation();
  const headingId = useId();
  const textId = useId();
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const element = textRef.current;
    // Measured only while clamped; expanding keeps the toggle in place.
    if (!element || isExpanded) return;
    const measure = () =>
      setOverflows(element.scrollHeight > element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isExpanded, text]);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-sm font-medium">
        {t(($) => $.training.procedure)}
      </h3>
      <p
        ref={textRef}
        id={textId}
        className={cn(
          "text-sm leading-6 whitespace-pre-wrap",
          !isExpanded && "line-clamp-4",
        )}
      >
        {text.trim()}
      </p>
      {overflows && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          aria-expanded={isExpanded}
          aria-controls={textId}
          onPress={() => setIsExpanded((expanded) => !expanded)}
        >
          {isExpanded
            ? t(($) => $.training.showLess)
            : t(($) => $.training.showFullProcedure)}
          {isExpanded ? (
            <ChevronUp className="size-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4" aria-hidden="true" />
          )}
        </Button>
      )}
    </section>
  );
}
