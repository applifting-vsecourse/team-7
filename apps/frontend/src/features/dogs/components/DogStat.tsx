import type { ComponentType, ReactNode, SVGProps } from "react";

import { cn } from "@/lib/utils";

/**
 * A row of DogStats: equal columns in one line on phones (each stat stacks
 * icon, value and label), a free-flowing row from `sm` up.
 */
export function DogStats({ children }: { children: ReactNode }) {
  return (
    <div
      data-stats
      className="grid auto-cols-fr grid-flow-col gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-x-10 sm:gap-y-4"
    >
      {children}
    </div>
  );
}

/** Figma Dog Stat: icon badge, value and supporting label. */
export function DogStat({
  icon: Icon,
  value,
  label,
  tone = "accent",
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  value: ReactNode;
  label: string;
  tone?: "accent" | "success" | "warning";
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 max-sm:in-data-stats:flex-col max-sm:in-data-stats:gap-2 max-sm:in-data-stats:text-center">
      <span
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-full max-sm:in-data-stats:size-10",
          {
            "bg-accent-soft text-foreground": tone === "accent",
            "bg-success-soft text-success-soft-foreground": tone === "success",
            "bg-warning-soft text-warning-soft-foreground": tone === "warning",
          },
        )}
      >
        <Icon
          className="size-6 max-sm:in-data-stats:size-5"
          aria-hidden="true"
        />
      </span>
      <div className="min-w-0">
        <p className="text-lg leading-7 font-semibold tracking-tight">
          {value}
        </p>
        <p className="text-sm leading-6 text-balance text-muted max-sm:in-data-stats:text-xs max-sm:in-data-stats:leading-4">
          {label}
        </p>
      </div>
    </div>
  );
}
