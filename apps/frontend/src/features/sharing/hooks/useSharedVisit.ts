import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useSetAtom } from "jotai";

import { recordVisit } from "@/features/sharing/api/shareQueryOptions";
import { markShareOpenedAtom } from "@/features/sharing/atoms/markShareOpenedAtom";

export function useSharedVisit(token: string, preview: boolean) {
  const { mutate } = useMutation({ mutationFn: recordVisit, retry: false });
  const markOpened = useSetAtom(markShareOpenedAtom);
  useEffect(() => {
    if (preview || !markOpened(token)) return;
    mutate({ token, action: "opened" });
  }, [markOpened, mutate, token, preview]);
  return () => mutate({ token, action: "clicked" });
}
