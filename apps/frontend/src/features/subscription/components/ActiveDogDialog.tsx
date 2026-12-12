import { useState } from "react";
import { CrownDiamond } from "@gravity-ui/icons";
import {
  Button,
  Description,
  Label,
  Modal,
  Radio,
  RadioGroup,
} from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { DogAvatar } from "@/entities/dog/components/DogAvatar";
import {
  dogChoicesQueryOptions,
  type Subscription,
} from "@/entities/subscription/api/subscriptionQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import { useChooseActiveDog } from "@/features/subscription/hooks/useSubscriptionMutations";

export function ActiveDogDialog({
  onUpgrade,
  onSaved,
}: {
  onUpgrade: () => void;
  onSaved: (data: Subscription) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const dogs = useQuery(dogChoicesQueryOptions(user?.id));
  const [selected, setSelected] = useState("");
  const [invalid, setInvalid] = useState(false);
  const mutation = useChooseActiveDog(onSaved);
  return (
    <Modal.Backdrop isOpen isDismissable={false} isKeyboardDismissDisabled>
      <Modal.Container scroll="outside">
        <Modal.Dialog className="bg-background sm:max-w-2xl">
          <Modal.Header>
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {t(($) => $.limits.plusEnded)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-5">
            <p>{t(($) => $.limits.chooseDogDescription)}</p>
            {dogs.isPending && <p role="status">{t(($) => $.dogs.loading)}</p>}
            {dogs.isError && (
              <div className="flex flex-col items-start gap-3">
                <p role="alert" className="text-sm text-danger">
                  {t(($) => $.limits.chooseDogLoadError)}
                </p>
                <Button variant="secondary" onPress={() => void dogs.refetch()}>
                  {t(($) => $.dogs.retry)}
                </Button>
              </div>
            )}
            {dogs.isSuccess && dogs.data.length === 0 && (
              <p className="text-sm text-muted">
                {t(($) => $.limits.chooseDogEmpty)}
              </p>
            )}
            {dogs.data && (
              <RadioGroup
                aria-label={t(($) => $.limits.activeDog)}
                value={selected}
                onChange={(value) => {
                  setSelected(value);
                  setInvalid(false);
                }}
                isDisabled={mutation.isPending}
                isInvalid={invalid}
              >
                {dogs.data.map((dog) => (
                  <Radio
                    key={dog.id}
                    value={dog.id}
                    aria-label={dog.name}
                    className="w-full"
                  >
                    <Radio.Content className="w-full gap-3 rounded-xl border border-border p-4 data-[selected=true]:border-accent">
                      <Radio.Control>
                        <Radio.Indicator />
                      </Radio.Control>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <Label>{dog.name}</Label>
                        <Description>
                          {dog.breed && `${dog.breed} · `}
                          {t(($) => $.limits.unfinishedGoals, {
                            count: dog.unfinishedGoals,
                          })}
                        </Description>
                      </div>
                      <DogAvatar dog={dog} />
                    </Radio.Content>
                  </Radio>
                ))}
              </RadioGroup>
            )}
            {invalid && (
              <p role="alert" className="text-sm text-danger">
                {t(($) => $.limits.chooseDogError)}
              </p>
            )}
            <Description>{t(($) => $.limits.choicePermanent)}</Description>
            {mutation.isError && (
              <p role="alert" className="text-danger">
                {t(($) => $.subscription.saveError)}
              </p>
            )}
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              className="flex-auto sm:flex-none"
              isPending={mutation.isPending}
              isDisabled={mutation.isPending || !dogs.data?.length}
              onPress={() => {
                if (!selected) setInvalid(true);
                else mutation.mutate(selected);
              }}
            >
              {t(($) => $.limits.confirmDog)}
            </Button>
            <Button
              className="flex-auto sm:flex-none"
              isDisabled={mutation.isPending}
              onPress={onUpgrade}
            >
              <CrownDiamond className="size-4" aria-hidden="true" />
              {t(($) => $.limits.renew)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
