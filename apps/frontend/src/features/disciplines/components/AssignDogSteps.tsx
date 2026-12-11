import { Alert, Button, Modal, Radio, RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { DisciplineDetail } from "@/features/disciplines/api/disciplinesQueryOptions";
import { useAssignDogSteps } from "@/features/disciplines/hooks/useAssignDogSteps";
import type { useAssignDiscipline } from "@/features/disciplines/hooks/useLibraryMutations";
import { DogAvatar } from "@/features/dogs/components/DogAvatar";

import { AssignDogGoalsStep } from "./AssignDogGoalsStep";
import { AssignDogMeta } from "./AssignDogMeta";
import { AssignDogProgress } from "./AssignDogProgress";
export function AssignDogSteps({
  discipline,
  assign,
  onClose,
}: {
  discipline: DisciplineDetail;
  assign: ReturnType<typeof useAssignDiscipline>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const {
    dogsQuery,
    assignedIds,
    availableDogs,
    selectedDog,
    setDogId,
    step,
    submit,
    back,
    next,
  } = useAssignDogSteps(discipline, assign, onClose);
  if (step === "goals" && selectedDog) {
    return (
      <AssignDogGoalsStep
        discipline={discipline}
        dog={selectedDog}
        isPending={assign.isPending}
        isError={assign.isError}
        onBack={back}
        onSubmit={(goals) => submit(selectedDog, goals)}
      />
    );
  }

  return (
    <>
      <Modal.Body className="flex flex-col gap-5">
        <AssignDogProgress step={1} />
        <p className="text-sm leading-6">
          {t(($) => $.disciplines.assignDialog.pickDog, {
            discipline: discipline.name,
          })}
        </p>
        {dogsQuery.isPending ? (
          <p role="status" className="text-sm text-muted">
            {t(($) => $.dogs.loading)}
          </p>
        ) : dogsQuery.isError ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-sm text-danger">{t(($) => $.dogs.loadError)}</p>
            <Button
              variant="secondary"
              onPress={() => void dogsQuery.refetch()}
            >
              {t(($) => $.dogs.retry)}
            </Button>
          </div>
        ) : availableDogs.length === 0 ? (
          <Alert status="accent">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {dogsQuery.data.length === 0
                  ? t(($) => $.disciplines.assignDialog.noDogs)
                  : t(($) => $.disciplines.assignDialog.allDogsAssigned)}
              </Alert.Title>
            </Alert.Content>
          </Alert>
        ) : (
          <RadioGroup
            aria-label={t(($) => $.disciplines.assignDialog.dogLabel)}
            value={selectedDog?.id ?? null}
            onChange={setDogId}
            className="flex flex-col gap-4"
          >
            {availableDogs.map((dog) => (
              <Radio key={dog.id} value={dog.id}>
                <Radio.Content className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 shadow-surface">
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <DogAvatar dog={dog} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm leading-6 font-medium">
                      {dog.name}
                    </span>
                    <AssignDogMeta dog={dog} />
                  </span>
                </Radio.Content>
              </Radio>
            ))}
          </RadioGroup>
        )}
        {assignedIds.size > 0 && availableDogs.length > 0 ? (
          <Alert status="accent">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {t(($) => $.disciplines.assignDialog.hiddenDogs)}
              </Alert.Title>
            </Alert.Content>
          </Alert>
        ) : null}
      </Modal.Body>
      <Modal.Footer className="flex-wrap">
        <Button
          variant="secondary"
          onPress={onClose}
          className="flex-auto sm:flex-none"
        >
          {t(($) => $.disciplines.cancel)}
        </Button>
        {selectedDog ? (
          <Button onPress={next} className="flex-auto sm:flex-none">
            {t(($) => $.disciplines.assignDialog.continue)}
          </Button>
        ) : null}
      </Modal.Footer>
    </>
  );
}
