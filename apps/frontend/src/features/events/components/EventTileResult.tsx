import { Comment, Video } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { RatingStars } from "@/components/RatingStars";
import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

export function EventTileResult({
  scheduledEvent,
}: {
  scheduledEvent: ScheduledEvent;
}) {
  const { t } = useTranslation();
  return (
    <>
      {scheduledEvent.rating != null && (
        <div className="pt-1">
          <RatingStars rating={scheduledEvent.rating} small />
        </div>
      )}
      {scheduledEvent.note && (
        <p className="flex items-center gap-1 pt-1 text-xs leading-5 text-muted">
          <Comment className="size-3 shrink-0" aria-hidden="true" />
          {t(($) => $.training.note)}
        </p>
      )}
      {scheduledEvent.hasVideo && (
        <p className="flex items-center gap-1 pt-1 text-xs leading-5 text-muted">
          <Video className="size-3 shrink-0" aria-hidden="true" />
          {t(($) => $.events.video)}
        </p>
      )}
    </>
  );
}
