/* oxlint-disable jsx-a11y/media-has-caption -- User-uploaded clips have no caption tracks in the current API. */
import { useEffect, useId, useRef, useState } from "react";
import { Video } from "@gravity-ui/icons";
import { Button, Spinner } from "@heroui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import { eventsKey } from "@/entities/event/api/eventsQueryOptions";
import { LockedFeature } from "@/entities/subscription/components/LockedFeature";
import { translateMessage } from "@/i18n/messages";

import { useSession } from "@/features/auth/hooks/useSession";
import { videosQueryOptions } from "@/features/events/videos/api/videosQueryOptions";
import {
  useRemoveVideo,
  useUploadVideo,
} from "@/features/events/videos/hooks/useVideoMutations";
import {
  VIDEO_ACCEPT,
  VIDEO_LIMIT,
} from "@/features/events/videos/lib/videoUpload";

import { VideoPlayer } from "./VideoPlayer";
import { VideoTile } from "./VideoTile";

export type ExerciseVideosProps = {
  dogId: string;
  sessionId: string;
  /** What the calendar tile currently shows (`ScheduledEvent.hasVideo`). */
  tileHasVideo: boolean;
  /** Training history: play only, no uploading or removing. */
  readOnly?: boolean;
  isDisabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
};

/**
 * Without Plus (`locked`) the section shows the lock (Figma M3); videos saved
 * while on Plus stay listed and can be deleted, but not played or added.
 */
export function ExerciseVideoList({
  dogId,
  sessionId,
  tileHasVideo,
  readOnly = false,
  isDisabled = false,
  onBusyChange,
  locked,
}: ExerciseVideosProps & { locked: boolean }) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [playing, setPlaying] = useState<string | null>(null);
  const videos = useQuery(videosQueryOptions(user?.id, dogId, sessionId));
  const upload = useUploadVideo(dogId, sessionId);
  const remove = useRemoveVideo(dogId, sessionId);
  // Tiles show whether a training has a video. Refresh them whenever this
  // list disagrees: after an upload or removal, when processing fails, or when
  // it failed while the dialog was closed.
  const hasVideo = videos.data?.some(
    (video) => !["failed", "deleting"].includes(video.status),
  );
  // Cached data shown while the list refetches may be older than the tile.
  const isFresh = videos.isFetchedAfterMount && !videos.isFetching;
  useEffect(() => {
    if (!isFresh || hasVideo === undefined || hasVideo === tileHasVideo) return;
    void client.invalidateQueries({ queryKey: eventsKey(user?.id) });
    void client.invalidateQueries({ queryKey: dogProfileKey(user?.id) });
  }, [client, hasVideo, isFresh, tileHasVideo, user?.id]);
  const busy = upload.isPending || remove.isPending;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  // History has nothing to do about a failed upload, so it lists none.
  const items =
    videos.data?.filter(
      (video) =>
        video.status !== "deleting" && !(readOnly && video.status === "failed"),
    ) ?? [];
  const atLimit = items.length >= VIDEO_LIMIT;
  const disabled = isDisabled || busy;
  // History can't add videos, so an empty list (its only video failed while
  // the tile still said "Video") has nothing to show until the tile refreshes.
  if (readOnly && videos.isSuccess && items.length === 0 && !locked) {
    return null;
  }
  const canAdd = !readOnly && !locked;
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-2">
      <h3 id={`${id}-heading`} className="text-sm font-medium">
        {t(($) => $.videos.title)}
      </h3>
      {locked && (
        <LockedFeature
          reason="videos"
          title={t(($) => $.limits.videosTitle)}
          description={t(($) => $.limits.videosDescription)}
        />
      )}
      {videos.isPending && (
        <p role="status" className="text-sm text-muted">
          {t(($) => $.videos.loading)}
        </p>
      )}
      {videos.isError && (
        <div
          role="alert"
          className="flex items-center gap-2 text-sm text-danger"
        >
          {t(($) => $.videos.loadError)}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onPress={() => void videos.refetch()}
          >
            {t(($) => $.videos.retry)}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-start gap-2">
        {items.map((video, index) => (
          <VideoTile
            key={video.id}
            video={video}
            number={index + 1}
            userId={user?.id}
            dogId={dogId}
            sessionId={sessionId}
            isDisabled={disabled}
            isRemoving={remove.isPending && remove.variables === video.id}
            canPlay={!locked}
            onPlay={() => setPlaying(video.id)}
            onRemove={readOnly ? undefined : () => remove.mutate(video.id)}
          />
        ))}
        {upload.isPending && (
          <div
            role="status"
            className="flex h-18 w-32 flex-col items-center justify-center gap-1 rounded-xl bg-default text-center text-xs"
          >
            <Spinner size="sm" />
            {upload.phase === "validating"
              ? t(($) => $.videos.validating)
              : t(($) => $.videos.uploading)}
          </div>
        )}
        {canAdd && (
          <input
            ref={input}
            id={id}
            type="file"
            accept={VIDEO_ACCEPT}
            className="hidden"
            aria-label={t(($) => $.videos.upload)}
            disabled={disabled || atLimit || !videos.isSuccess || !user}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file && !disabled && !atLimit && videos.isSuccess) {
                upload.mutate(file);
              }
            }}
          />
        )}
        {canAdd && !atLimit && (
          <Button
            type="button"
            variant="outline"
            className="h-18 w-32 flex-col gap-1"
            isDisabled={disabled || !videos.isSuccess || !user}
            aria-describedby={`${id}-hint`}
            onPress={() => input.current?.click()}
          >
            <Video className="size-5" aria-hidden="true" />
            {t(($) => $.videos.upload)}
          </Button>
        )}
      </div>
      {canAdd && (
        <p id={`${id}-hint`} className="text-xs leading-5 text-muted">
          {atLimit ? t(($) => $.videos.limit) : t(($) => $.videos.hint)}
        </p>
      )}
      {locked && !readOnly && items.length > 0 && (
        <p className="text-xs leading-5 text-muted">
          {t(($) => $.limits.videosStored)}
        </p>
      )}
      {upload.isError && (
        <p role="alert" className="text-sm text-danger">
          {upload.error.message.startsWith("videos.")
            ? translateMessage(t, upload.error.message)
            : t(($) => $.videos.uploadError)}
        </p>
      )}
      {remove.isError && (
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.videos.removeError)}
        </p>
      )}
      {playing && (
        <VideoPlayer
          userId={user?.id}
          dogId={dogId}
          sessionId={sessionId}
          videoId={playing}
          onClose={() => setPlaying(null)}
        />
      )}
    </section>
  );
}
