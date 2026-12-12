import {
  ArrowRotateLeft,
  ChevronDown,
  EllipsisVertical,
  Xmark,
} from "@gravity-ui/icons";
import { Button, Dropdown, Label, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type {
  ClickerSession,
  Measurement,
} from "@/entities/clicker/atoms/clickerAtom";

import type { useClickerSession } from "@/features/clicker/hooks/useClickerSession";

import { ClickerReadout } from "./ClickerReadout";
import { DiscardClickerDialog } from "./DiscardClickerDialog";

type Props = Pick<
  ReturnType<typeof useClickerSession>,
  | "discard"
  | "setDiscard"
  | "attempt"
  | "minimize"
  | "undoAttempt"
  | "finish"
  | "discardSession"
> & {
  session: ClickerSession;
  result: Measurement;
};

export function FullClicker({
  session,
  result,
  discard,
  setDiscard,
  attempt,
  minimize,
  undoAttempt,
  finish,
  discardSession,
}: Props) {
  const { t } = useTranslation();
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={false}
      onOpenChange={(open) => {
        if (!open) minimize();
      }}
    >
      <Modal.Container size="full" scroll="outside">
        <Modal.Dialog
          className="clicker-screen bg-background"
          aria-label={t(($) => $.clicker.title)}
        >
          <div className="flex w-full items-center gap-3">
            <Button
              variant="tertiary"
              isIconOnly
              aria-label={t(($) => $.clicker.minimize)}
              onPress={minimize}
            >
              <ChevronDown className="size-4" aria-hidden="true" />
            </Button>
            <div className="min-w-0 flex-1 text-center">
              <Modal.Heading className="text-base leading-7 font-semibold">
                {session.event.exercise?.name}
              </Modal.Heading>
              <p className="text-sm leading-6 text-muted">
                {t(($) => $.clicker.context, {
                  dog: session.event.dog.name,
                  discipline: session.event.exercise?.goal.discipline.name,
                })}
              </p>
            </div>
            <Dropdown>
              <Button
                variant="tertiary"
                isIconOnly
                aria-label={t(($) => $.training.menu)}
              >
                <EllipsisVertical className="size-4" aria-hidden="true" />
              </Button>
              <Dropdown.Popover placement="bottom end">
                <Dropdown.Menu onAction={() => setDiscard(true)}>
                  <Dropdown.Item
                    id="discard"
                    variant="danger"
                    textValue={t(($) => $.clicker.discard)}
                  >
                    <Xmark className="size-4" aria-hidden="true" />
                    <Label>{t(($) => $.clicker.discard)}</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>
          <div className="flex w-full max-w-120 flex-1 flex-col gap-6 self-center">
            <ClickerReadout result={result} />
            <div className="flex flex-1 flex-col gap-3">
              <Button
                variant="tertiary"
                className="h-30 w-full shrink-0 flex-col gap-1"
                onPress={() => attempt(false)}
              >
                <span className="text-3xl font-semibold">
                  {t(($) => $.clicker.addAttempt)}
                </span>
                <span className="text-base font-normal">
                  {t(($) => $.clicker.unsuccessfulAttempt)}
                </span>
              </Button>
              <Button
                className="h-auto min-h-48 w-full flex-1 flex-col gap-1"
                onPress={() => attempt(true)}
              >
                <span className="text-clicker-action font-semibold">
                  {t(($) => $.clicker.click)}
                </span>
                <span className="text-base font-normal">
                  {t(($) => $.clicker.successfulAttempt)}
                </span>
              </Button>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="ghost"
                className="flex-auto sm:flex-none"
                isDisabled={!session.attempts.length}
                onPress={undoAttempt}
              >
                <ArrowRotateLeft className="size-4" aria-hidden="true" />
                {t(($) => $.clicker.undoLast)}
              </Button>
              <Button
                variant="secondary"
                className="flex-auto"
                onPress={finish}
              >
                {t(($) => $.clicker.finish)}
              </Button>
            </div>
          </div>
          {discard && (
            <DiscardClickerDialog
              result={result}
              onOpenChange={setDiscard}
              onDiscard={discardSession}
            />
          )}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
