import type { ComponentType, ReactNode, SVGProps } from "react";
import { Avatar, AvatarGroup, Chip, Separator } from "@heroui/react";

import { cn } from "@/lib/utils";

export type Benefit = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  text: string;
};

/** One plan on the landing pricing: avatars, name, price, terms and benefits. */
export function PlanCard({
  isPlus = false,
  dogs,
  name,
  badge,
  tagline,
  price,
  perMonth,
  terms,
  benefits,
  action,
}: {
  isPlus?: boolean;
  dogs: string[];
  name: string;
  badge?: string;
  tagline: string;
  price: string;
  perMonth: string;
  terms: ReactNode;
  benefits: Benefit[];
  action?: ReactNode;
}) {
  return (
    // Both cards fill the row height so the Plus action lines up on desktop.
    <article
      className={cn(
        "flex h-full flex-col gap-6 rounded-2xl bg-background p-6 shadow-card",
        isPlus &&
          "border border-accent bg-linear-to-br from-accent/2 to-accent/15",
      )}
    >
      <div className="flex flex-col gap-2">
        {/* Decorative: the benefits below say how many dogs each plan allows. */}
        <AvatarGroup aria-hidden="true" overlap="ring">
          {dogs.map((src) => (
            <Avatar key={src}>
              <Avatar.Image alt="" src={src} />
            </Avatar>
          ))}
          {isPlus ? <AvatarGroup.Count>+</AvatarGroup.Count> : null}
        </AvatarGroup>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="text-2xl font-semibold tracking-tight">{name}</h3>
          {badge ? (
            <Chip color="accent" size="sm" variant="soft">
              <Chip.Label>{badge}</Chip.Label>
            </Chip>
          ) : null}
        </div>
        <p className="font-semibold">{tagline}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "text-4xl font-semibold tracking-tight",
              isPlus && "text-accent-soft-foreground",
            )}
          >
            {price}
          </span>
          <span>{perMonth}</span>
        </p>
        {terms}
      </div>
      <Separator />
      <ul className="flex flex-col gap-3">
        {benefits.map(({ icon: Icon, text }) => (
          <li key={text} className="flex gap-3 leading-7">
            <span className="flex h-7 shrink-0 items-center">
              <Icon className="size-5 text-accent" aria-hidden="true" />
            </span>
            {text}
          </li>
        ))}
      </ul>
      {action ? <div className="mt-auto">{action}</div> : null}
    </article>
  );
}
