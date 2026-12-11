import {
  type ComponentPropsWithoutRef,
  useEffect,
  useRef,
  useState,
} from "react";

/**
 * Wrap a PresenceList in a visible or scrolling container with this. Exiting
 * items leave the flow at once, so the container would shrink under them and
 * they would overflow it; this keeps its height until they are gone.
 */
export function PresenceHeight({
  className,
  children,
}: ComponentPropsWithoutRef<"div">) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [minHeight, setMinHeight] = useState<number>();

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() =>
      setMinHeight(content.offsetHeight),
    );
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="hold-height" style={{ minHeight }}>
      <div ref={contentRef} className={className}>
        {children}
      </div>
    </div>
  );
}
