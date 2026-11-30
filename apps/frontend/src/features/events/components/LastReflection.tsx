import { Bulb } from "@gravity-ui/icons";
import { Alert } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { useSession } from "@/features/auth/hooks/useSession";
import { dogExerciseQueryOptions } from "@/features/dogs/api/dogExerciseQueryOptions";

import { isHelpedTag } from "../lib/helpedTags";

/**
 * US-014: before a training, what helped last time in the same exercise for
 * the same dog: the latest earlier completion with tags or a note.
 */
export function LastReflection({
  dogId,
  exerciseId,
  before,
}: {
  dogId: string;
  exerciseId: string;
  before: string;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const query = useQuery(dogExerciseQueryOptions(user?.id, dogId, exerciseId));
  const last = query.data?.events
    .filter(
      (event) =>
        event.completedAt &&
        parseISO(event.completedAt) < parseISO(before) &&
        (event.helped.length > 0 || event.note),
    )
    .toSorted((a, b) => b.completedAt!.localeCompare(a.completedAt!))[0];
  if (!last) return null;
  const tags = last.helped
    .filter(isHelpedTag)
    .map((tag) => t(($) => $.training.helped.tags[tag]).toLowerCase());
  return (
    <Alert status="accent" className="animate-enter">
      <Alert.Indicator>
        <Bulb className="size-5" aria-hidden="true" />
      </Alert.Indicator>
      <Alert.Content>
        <Alert.Title>
          {tags.length
            ? t(($) => $.training.helped.recall, { tags: tags.join(", ") })
            : t(($) => $.training.helped.recallNote)}
        </Alert.Title>
        {last.note && (
          <Alert.Description>
            {t(($) => $.training.helped.quote, { note: last.note })}
          </Alert.Description>
        )}
      </Alert.Content>
    </Alert>
  );
}
