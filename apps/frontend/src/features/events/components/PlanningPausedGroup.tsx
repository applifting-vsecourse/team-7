import { CirclePause } from "@gravity-ui/icons";
import { Disclosure } from "@heroui/react";
/** Read-only names of paused goals / exercises; collapsed, as secondary information. */
export function PlanningPausedGroup({
  title,
  items,
}: {
  title: string;
  items: [id: string, name: string][];
}) {
  return (
    <Disclosure>
      <Disclosure.Heading>
        {/* The kit's trigger is inline-block; keep title and chevron in one row. */}
        <Disclosure.Trigger className="inline-flex items-center gap-2 text-sm font-medium text-muted">
          {title}
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <ul className="flex flex-col gap-2 pt-2">
          {items.map(([id, name]) => (
            <li
              key={id}
              className="flex items-center gap-2 text-sm font-medium text-muted"
            >
              <CirclePause className="size-3.5 shrink-0" aria-hidden="true" />
              {name}
            </li>
          ))}
        </ul>
      </Disclosure.Content>
    </Disclosure>
  );
}
