import {
  Calendar,
  Circle,
  EllipsisVertical,
  TrashBin,
} from "@gravity-ui/icons";
import { Button, Dropdown, Label } from "@heroui/react";
import { useTranslation } from "react-i18next";

type Props = {
  completed: boolean;
  overdue: boolean;
  busy: boolean;
  onAction: (key: string | number) => void;
};

export function ScheduledExerciseMenu({
  completed,
  overdue,
  busy,
  onAction,
}: Props) {
  const { t } = useTranslation();
  return (
    <Dropdown>
      <Button
        variant="tertiary"
        isIconOnly
        isDisabled={busy}
        aria-label={t(($) => $.training.menu)}
      >
        <EllipsisVertical className="size-4" aria-hidden="true" />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu onAction={onAction}>
          {completed ? (
            <Dropdown.Item
              id="reopen"
              textValue={
                overdue
                  ? t(($) => $.training.markUnfinished)
                  : t(($) => $.training.reopen)
              }
            >
              <Circle className="size-4" aria-hidden="true" />
              <Label>
                {overdue
                  ? t(($) => $.training.markUnfinished)
                  : t(($) => $.training.reopen)}
              </Label>
            </Dropdown.Item>
          ) : (
            <Dropdown.Item id="schedule" textValue={t(($) => $.training.move)}>
              <Calendar className="size-4" aria-hidden="true" />
              <Label>{t(($) => $.training.move)}</Label>
            </Dropdown.Item>
          )}
          <Dropdown.Item
            id="delete"
            variant="danger"
            className="text-danger"
            textValue={t(($) => $.training.delete)}
          >
            <TrashBin className="size-4" aria-hidden="true" />
            <Label>{t(($) => $.training.delete)}</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
