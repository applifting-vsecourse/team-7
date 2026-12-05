import type { ReactNode } from "react";

/** Figma "State container": an icon badge, a heading and one sentence. */
export function SharedState({
  icon,
  title,
  description,
  action,
  headingLevel: Heading = "h2",
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  headingLevel?: "h1" | "h2";
}) {
  return (
    <div className="flex animate-enter flex-col items-center gap-3 rounded-3xl bg-background px-6 py-8 text-center md:px-12">
      {icon && (
        <span className="mb-5 flex size-16 items-center justify-center rounded-full bg-default text-muted">
          {icon}
        </span>
      )}
      <Heading className="text-2xl font-semibold tracking-tight">
        {title}
      </Heading>
      <p className="max-w-prose text-base leading-7">{description}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
