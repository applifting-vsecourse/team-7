import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";

import { recordVisit } from "@/features/sharing/api/shareQueryOptions";

export function useSharedVisit(token: string, preview: boolean) {
  const { mutate } = useMutation({ mutationFn: recordVisit, retry: false });
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (preview || opened.current === token) return;
    opened.current = token;
    mutate({ token, action: "opened" });
  }, [mutate, token, preview]);
  return () => mutate({ token, action: "clicked" });
}
