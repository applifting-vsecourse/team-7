import { useState } from "react";
import {
  Button,
  Calendar,
  DateField,
  DatePicker,
  FieldError,
  Form,
  Input,
  Label,
  Modal,
  TextField,
} from "@heroui/react";
import { parseDate, today } from "@internationalized/date";
import { useTranslation } from "react-i18next";

import { useGoalExam } from "../hooks/useGoalExam";

/** US-015: the date (required) and an optional name of an exam or competition. */
export function GoalExamDialog({
  dogId,
  disciplineId,
  goalId,
  goalName,
  initial,
  onClose,
}: {
  dogId: string;
  disciplineId: string;
  goalId: string;
  goalName: string;
  initial: { date: string | null; name: string | null };
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [date, setDate] = useState(initial.date);
  const [name, setName] = useState(initial.name ?? "");
  const [tried, setTried] = useState(false);
  const save = useGoalExam(dogId, disciplineId, goalId, onClose);
  const minDate = today(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const missing = tried && !date;
  return (
    <Modal
      isOpen
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <Modal.Backdrop isDismissable={!save.isPending}>
        <Modal.Container size="sm" scroll="outside">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{t(($) => $.exam.dialogTitle)}</Modal.Heading>
            </Modal.Header>
            <Form
              validationBehavior="aria"
              onSubmit={(event) => {
                event.preventDefault();
                setTried(true);
                if (date) save.mutate({ date, name: name.trim() || null });
              }}
            >
              <Modal.Body className="flex flex-col gap-5">
                <p className="text-sm leading-6 text-muted">
                  {t(($) => $.exam.dialogHint, { goal: goalName })}
                </p>
                <DatePicker
                  value={date ? parseDate(date) : null}
                  onChange={(value) => setDate(value?.toString() ?? null)}
                  minValue={minDate}
                  isRequired
                  isInvalid={missing}
                  isDisabled={save.isPending}
                  validationBehavior="aria"
                  className="w-full min-w-0"
                >
                  <Label>{t(($) => $.exam.date)}</Label>
                  <DateField.Group fullWidth className="min-w-0">
                    <DateField.Input>
                      {(segment) => <DateField.Segment segment={segment} />}
                    </DateField.Input>
                    <DateField.Suffix>
                      <DatePicker.Trigger>
                        <DatePicker.TriggerIndicator />
                      </DatePicker.Trigger>
                    </DateField.Suffix>
                  </DateField.Group>
                  <FieldError>{t(($) => $.exam.dateRequired)}</FieldError>
                  <DatePicker.Popover>
                    <Calendar aria-label={t(($) => $.exam.date)}>
                      <Calendar.Header>
                        <Calendar.Heading />
                        <Calendar.NavButton slot="previous" />
                        <Calendar.NavButton slot="next" />
                      </Calendar.Header>
                      <Calendar.Grid>
                        <Calendar.GridHeader>
                          {(day) => (
                            <Calendar.HeaderCell>{day}</Calendar.HeaderCell>
                          )}
                        </Calendar.GridHeader>
                        <Calendar.GridBody>
                          {(day) => <Calendar.Cell date={day} />}
                        </Calendar.GridBody>
                      </Calendar.Grid>
                    </Calendar>
                  </DatePicker.Popover>
                </DatePicker>
                <TextField
                  value={name}
                  onChange={setName}
                  maxLength={100}
                  isDisabled={save.isPending}
                >
                  <Label>{t(($) => $.exam.name)}</Label>
                  <Input placeholder={t(($) => $.exam.namePlaceholder)} />
                </TextField>
              </Modal.Body>
              <Modal.Footer className="flex-wrap">
                {initial.date && (
                  <Button
                    variant="tertiary"
                    className="flex-auto sm:mr-auto sm:flex-none"
                    isDisabled={save.isPending}
                    onPress={() => save.mutate({ date: null, name: null })}
                  >
                    {t(($) => $.exam.remove)}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  className="flex-auto sm:flex-none"
                  isDisabled={save.isPending}
                  onPress={onClose}
                >
                  {t(($) => $.dogs.cancel)}
                </Button>
                <Button
                  type="submit"
                  className="flex-auto sm:flex-none"
                  isPending={save.isPending}
                >
                  {t(($) => $.exam.save)}
                </Button>
              </Modal.Footer>
            </Form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
