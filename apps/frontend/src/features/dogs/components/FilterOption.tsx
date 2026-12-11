import type { ReactNode } from "react";
import { Checkbox } from "@heroui/react";

export function FilterOption({
  children,
  isSelected,
  isIndeterminate = false,
  onChange,
}: {
  children: ReactNode;
  isSelected: boolean;
  isIndeterminate?: boolean;
  onChange: (selected: boolean) => void;
}) {
  return (
    <Checkbox
      isSelected={isSelected}
      isIndeterminate={isIndeterminate}
      onChange={onChange}
      className="max-w-full"
    >
      <Checkbox.Content className="min-h-12 max-w-full interactive-lift cursor-pointer gap-3 rounded-3xl bg-surface-secondary px-3 py-1 text-sm leading-6 font-medium data-[indeterminate=true]:bg-accent-soft data-[selected=true]:bg-accent-soft">
        {children}
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Content>
    </Checkbox>
  );
}
