import { useId } from "react";
import { Description, Radio } from "@heroui/react";

export function DisciplineRadio({
  value,
  name,
  description,
  details,
  isDisabled,
}: {
  value: string;
  name: string;
  description: string;
  /** Longer text under the name, clamped (the catalog's description). */
  details?: string;
  isDisabled?: boolean;
}) {
  const id = useId();
  return (
    // The card is the Radio.Content (the clickable label), so the whole tile,
    // description included, selects the discipline.
    <Radio
      value={value}
      isDisabled={isDisabled}
      className="w-full"
      // Name only; the summary is the description.
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-summary`}
    >
      <Radio.Content className="flex w-full items-start gap-3 rounded-3xl bg-surface p-4 shadow-card">
        {/* mt-1 centres the 16px control on the name's 24px line. */}
        <Radio.Control className="mt-1">
          <Radio.Indicator />
        </Radio.Control>
        <span className="flex min-w-0 flex-col">
          <span id={`${id}-name`} className="text-sm leading-6 font-medium">
            {name}
          </span>
          {details && (
            <span className="line-clamp-2 text-xs leading-5 text-muted">
              {details}
            </span>
          )}
          <Description id={`${id}-summary`}>{description}</Description>
        </span>
      </Radio.Content>
    </Radio>
  );
}
