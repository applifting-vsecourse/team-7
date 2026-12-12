/* oxlint-disable jsx-a11y/media-has-caption -- User-uploaded clips have no caption tracks in the current API. */
import { useState } from "react";
import { Button, Modal } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { playbackQueryOptions } from "@/features/events/videos/api/videosQueryOptions";

export function VideoPlayer({
  userId,
  dogId,
  sessionId,
  videoId,
  onClose,
}: {
  userId: string | undefined;
  dogId: string;
  sessionId: string;
  videoId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [mediaError, setMediaError] = useState(false);
  const playback = useQuery({
    ...playbackQueryOptions(userId, dogId, sessionId, videoId),
    staleTime: 0,
  });
  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog
          className="overflow-hidden bg-background p-0"
          aria-label={t(($) => $.videos.player)}
        >
          <Modal.CloseTrigger aria-label={t(($) => $.videos.close)} />
          <Modal.Body className="m-0 p-0">
            {playback.isPending && (
              <p role="status" className="p-6">
                {t(($) => $.videos.loading)}
              </p>
            )}
            {playback.isError || mediaError ? (
              <div role="alert" className="flex flex-col gap-2 p-6">
                <p className="text-sm text-danger">
                  {t(($) => $.videos.playbackError)}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => {
                    setMediaError(false);
                    void playback.refetch();
                  }}
                >
                  {t(($) => $.videos.retry)}
                </Button>
              </div>
            ) : (
              playback.data && (
                <video
                  key={playback.data.url}
                  src={playback.data.url}
                  controls
                  playsInline
                  className="block aspect-video w-full"
                  aria-label={t(($) => $.videos.player)}
                  onError={() => setMediaError(true)}
                />
              )
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
