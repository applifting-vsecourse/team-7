import { CircleCheck } from "@gravity-ui/icons";
import { Alert, Button, Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

/** US-008: offers mastering an exercise; the handler always decides. */
export function MasteryPrompt({
  dogName,
  isPending,
  onMaster,
}: {
  dogName: string;
  isPending: boolean;
  onMaster: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Alert status="success">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>
          {t(($) => $.mastery.exerciseReady, { name: dogName })}
        </Alert.Title>
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          isDisabled={isPending}
          onPress={onMaster}
        >
          <CircleCheck className="size-4" aria-hidden="true" />
          {t(($) => $.status.markMastered)}
        </Button>
      </Alert.Content>
    </Alert>
  );
}

/** The "Mastered" status chip; celebrates a change made on screen. */
export function MasteredChip({ celebrate }: { celebrate: boolean }) {
  const { t } = useTranslation();
  return (
    <Chip
      color="success"
      size="sm"
      className={cn(celebrate && "animate-celebrate")}
    >
      <CircleCheck
        className={cn("size-3", celebrate && "animate-pop")}
        aria-hidden="true"
      />
      <Chip.Label>{t(($) => $.status.mastered)}</Chip.Label>
    </Chip>
  );
}
