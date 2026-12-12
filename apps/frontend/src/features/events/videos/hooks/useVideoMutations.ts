import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  removeVideo,
  uploadVideo,
} from "@/features/events/videos/api/videoMutations";
import { videosQueryOptions } from "@/features/events/videos/api/videosQueryOptions";
import { validateVideo } from "@/features/events/videos/lib/videoUpload";

function useRefreshVideos(dogId: string, sessionId: string) {
  const { user } = useSession();
  const client = useQueryClient();
  return () =>
    client.invalidateQueries({
      queryKey: videosQueryOptions(user?.id, dogId, sessionId).queryKey,
    });
}

export function useUploadVideo(dogId: string, sessionId: string) {
  const [phase, setPhase] = useState<"validating" | "uploading">("validating");
  const refresh = useRefreshVideos(dogId, sessionId);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      setPhase("validating");
      await validateVideo(file);
      setPhase("uploading");
      await uploadVideo(dogId, sessionId, file);
    },
    onSettled: refresh,
  });
  return { ...upload, phase };
}

export function useRemoveVideo(dogId: string, sessionId: string) {
  const refresh = useRefreshVideos(dogId, sessionId);
  return useMutation({
    mutationFn: (videoId: string) => removeVideo(dogId, sessionId, videoId),
    onSuccess: refresh,
  });
}
