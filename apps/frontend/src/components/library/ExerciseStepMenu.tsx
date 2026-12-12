import {
  ArrowDown,
  ArrowUp,
  EllipsisVertical,
  TrashBin,
} from "@gravity-ui/icons";
import { Button, Dropdown, Label } from "@heroui/react";
import { useTranslation } from "react-i18next";

/** Keyboard- and touch-friendly alternative to dragging a step. */
export function ExerciseStepMenu({
  index,
  count,
  isDisabled,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  isDisabled: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const isFirst = index === 0;
  const isLast = index === count - 1;

  return (
    <Dropdown>
      <Button
        type="button"
        variant="ghost"
        size="md"
        isIconOnly
        isDisabled={isDisabled}
        aria-label={t(($) => $.exerciseSteps.menu, { number: index + 1 })}
      >
        <EllipsisVertical className="size-4" aria-hidden="true" />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          disabledKeys={[
            ...(isFirst ? ["up"] : []),
            ...(isLast ? ["down"] : []),
          ]}
          onAction={(key) => {
            if (key === "delete") onRemove();
            else if (key === "up" && !isFirst) onMove(index - 1);
            else if (key === "down" && !isLast) onMove(index + 1);
          }}
        >
          <Dropdown.Item id="up" textValue={t(($) => $.exerciseSteps.moveUp)}>
            <ArrowUp className="size-4" aria-hidden="true" />
            <Label>{t(($) => $.exerciseSteps.moveUp)}</Label>
          </Dropdown.Item>
          <Dropdown.Item
            id="down"
            textValue={t(($) => $.exerciseSteps.moveDown)}
          >
            <ArrowDown className="size-4" aria-hidden="true" />
            <Label>{t(($) => $.exerciseSteps.moveDown)}</Label>
          </Dropdown.Item>
          <Dropdown.Item
            id="delete"
            variant="danger"
            textValue={t(($) => $.exerciseSteps.delete)}
          >
            <TrashBin className="size-4" aria-hidden="true" />
            <Label>{t(($) => $.exerciseSteps.delete)}</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
