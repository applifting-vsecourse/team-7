import { Play, Video, Xmark } from "@gravity-ui/icons";
import { Button, Spinner } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import {
  type ExerciseVideo,
  playbackQueryOptions,
} from "@/features/events/videos/api/videosQueryOptions";

export function VideoTile({
  video,
  number,
  userId,
  dogId,
  sessionId,
  isDisabled,
  isRemoving,
  canPlay,
  onPlay,
  onRemove,
}: {
  video: ExerciseVideo;
  number: number;
  userId: string | undefined;
  dogId: string;
  sessionId: string;
  isDisabled: boolean;
  isRemoving: boolean;
  canPlay: boolean;
  onPlay: () => void;
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  const completed = video.status === "completed";
  // Without Plus a saved video shows as a plain tile: no thumbnail, no play.
  const playable = completed && canPlay;
  const failed = video.status === "failed";
  const playback = useQuery({
    ...playbackQueryOptions(userId, dogId, sessionId, video.id),
    enabled: Boolean(userId) && playable,
  });
  const seconds = Math.floor(video.duration ?? 0);
  return (
    <div className="flex w-32 flex-col gap-1">
      <div className="relative h-18">
        <Button
          type="button"
          variant="secondary"
          className="relative h-18 w-32 overflow-hidden"
          isDisabled={isDisabled || !playable}
          aria-label={t(($) => $.videos.play, { number })}
          onPress={onPlay}
        >
          {playback.data && (
            <video
              src={`${playback.data.url}#t=0.001`}
              preload="metadata"
              muted
              playsInline
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover"
            />
          )}
          {playable ? (
            <Play
              className="relative size-8 rounded-full bg-background/90 p-2"
              aria-hidden="true"
            />
          ) : failed || completed ? (
            <Video className="size-5" aria-hidden="true" />
          ) : (
            <Spinner size="sm" />
          )}
          {completed && video.duration !== null && (
            <span className="absolute right-1 bottom-1 rounded bg-background/90 px-1 text-xs">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </span>
          )}
        </Button>
        {onRemove && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isIconOnly
            className="absolute top-1 right-1 size-6 min-w-6"
            aria-label={t(($) => $.videos.remove, { number })}
            isDisabled={isDisabled}
            isPending={isRemoving}
            onPress={onRemove}
          >
            <Xmark className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      {!completed && (
        <p
          role="status"
          className={failed ? "text-xs text-danger" : "text-xs text-muted"}
        >
          {failed
            ? video.error === "invalidVideo"
              ? t(($) => $.videos.invalid)
              : t(($) => $.videos.failed)
            : video.status === "uploading"
              ? t(($) => $.videos.uploading)
              : t(($) => $.videos.processing)}
        </p>
      )}
    </div>
  );
}
