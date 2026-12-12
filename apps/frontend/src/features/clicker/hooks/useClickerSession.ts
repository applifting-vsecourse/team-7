import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";

import { clickerAtom, measure } from "@/entities/clicker/atoms/clickerAtom";

import { useSession } from "@/features/auth/hooks/useSession";
import { clickerFeedback } from "@/features/clicker/lib/feedback";

export function useClickerSession() {
  const { user, isPending } = useSession();
  const [session, setSession] = useAtom(clickerAtom);
  const [now, setNow] = useState(Date.now);
  const [discard, setDiscard] = useState(false);
  const hasSession = Boolean(session);
  const running = Boolean(session && session.view !== "review");
  const full = session?.view === "full";

  useEffect(() => {
    if (!session || isPending) return;
    if (!user || user.id !== session.userId) setSession(null);
  }, [user, isPending, session, setSession]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!hasSession) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasSession]);

  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let disposed = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (disposed) await acquired.release();
        else lock = acquired;
      } catch {
        /* Unsupported or denied: counting remains available. */
      }
    };
    void request();
    const onVisible = () => {
      void request();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      disposed = true;
      void lock?.release();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [running]);

  const attempt = useCallback(
    (success: boolean) => {
      clickerFeedback(success);
      setSession((current) =>
        current && current.attempts.length < 1000000
          ? { ...current, attempts: [...current.attempts, success] }
          : current,
      );
    },
    [setSession],
  );

  useEffect(() => {
    if (!full || discard) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.code !== "Space" ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      if (
        (event.target as HTMLElement)?.closest(
          "button, input, textarea, [role=menu], [role=menuitem], [contenteditable=true]",
        )
      ) {
        return;
      }
      event.preventDefault();
      attempt(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, discard, attempt]);
  const minimize = () =>
    setSession((current) => current && { ...current, view: "minimized" });
  const resume = () =>
    setSession(
      (current) =>
        current && {
          ...current,
          view: "full",
          startedAt:
            current.elapsedSeconds === undefined
              ? current.startedAt
              : Date.now() - current.elapsedSeconds * 1000,
          elapsedSeconds: undefined,
        },
    );
  const undoAttempt = () =>
    setSession(
      (current) =>
        current && { ...current, attempts: current.attempts.slice(0, -1) },
    );
  const finish = () =>
    setSession(
      (current) =>
        current && {
          ...current,
          elapsedSeconds: measure(current).elapsedSeconds,
          view: "review",
        },
    );
  const clear = () => setSession(null);
  const discardSession = () => {
    setDiscard(false);
    clear();
  };

  return {
    session: session?.userId === user?.id ? session : null,
    now,
    discard,
    setDiscard,
    attempt,
    minimize,
    resume,
    undoAttempt,
    finish,
    clear,
    discardSession,
  };
}
