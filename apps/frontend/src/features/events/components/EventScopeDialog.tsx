import { Alert, Button, Label, Modal, Radio, RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { EventScope } from "@/features/events/api/eventMutations";
import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

import { TrainingMeta } from "./TrainingMeta";
export function EventScopeDialog({
  event,
  kind,
  time,
  scope,
  onScopeChange,
  busy,
  error,
  onBack,
  onClose,
  onConfirm,
}: {
  event: ScheduledEvent;
  kind: "delete" | "schedule";
  time: string;
  scope: EventScope;
  onScopeChange: (scope: EventScope) => void;
  busy: boolean;
  error: boolean;
  onBack: () => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const deleting = kind === "delete";
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={!busy}
      isKeyboardDismissDisabled={busy}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog className="bg-background sm:max-w-160">
          <Modal.CloseTrigger
            isDisabled={busy}
            aria-label={t(($) => $.training.close)}
          />
          <Modal.Header>
            <Modal.Heading
              className={
                deleting ? undefined : "text-2xl font-semibold tracking-tight"
              }
            >
              {deleting
                ? t(($) => $.recurrence.deleteTitle)
                : t(($) => $.recurrence.changeTitle)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-6">
            <TrainingMeta event={event} showName />
            <RadioGroup
              aria-label={
                deleting
                  ? t(($) => $.recurrence.deleteTitle)
                  : t(($) => $.recurrence.changeTitle)
              }
              value={scope}
              onChange={(value) => onScopeChange(value as EventScope)}
              isDisabled={busy}
            >
              <Radio value="single">
                <Radio.Content>
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Label>{t(($) => $.recurrence.onlyThis)}</Label>
                </Radio.Content>
              </Radio>
              {!event.completedAt && (
                <Radio value="following">
                  <Radio.Content>
                    <Radio.Control>
                      <Radio.Indicator />
                    </Radio.Control>
                    <Label>{t(($) => $.recurrence.thisAndFollowing)}</Label>
                  </Radio.Content>
                </Radio>
              )}
            </RadioGroup>
            {scope === "following" && (
              <Alert role="alert" status={deleting ? "warning" : "accent"}>
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    {t(($) => $.recurrence.followingCount, {
                      count: event.seriesRemainingCount ?? 1,
                    })}
                  </Alert.Title>
                  <Alert.Description>
                    {deleting
                      ? t(($) => $.recurrence.deleteWarning)
                      : t(($) => $.recurrence.changeWarning, { time })}
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}
            {error && (
              <p role="alert" className="text-sm text-danger-soft-foreground">
                {t(($) => $.training.error)}
              </p>
            )}
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              className="flex-auto sm:flex-none"
              isDisabled={busy}
              onPress={onBack}
            >
              {t(($) => $.training.back)}
            </Button>
            <Button
              variant={deleting ? "danger" : "primary"}
              className="flex-auto sm:flex-none"
              isPending={busy}
              isDisabled={busy}
              onPress={onConfirm}
            >
              {deleting
                ? t(($) => $.training.delete)
                : t(($) => $.recurrence.saveSingle)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
