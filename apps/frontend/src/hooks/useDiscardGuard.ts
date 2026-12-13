import { useEffect, useState } from "react";

/**
 * Closing a dialog with unsaved input (Escape, backdrop, close button,
 * Cancel) asks first. The form reports its state with `useReportDirty`;
 * render `DiscardChangesDialog` with `discard`.
 */
export function useDiscardGuard(close: () => void) {
  const [isDirty, setIsDirty] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  return {
    setIsDirty,
    requestClose: () => (isDirty ? setIsConfirming(true) : close()),
    discard: {
      isOpen: isConfirming,
      onOpenChange: setIsConfirming,
      onConfirm: () => {
        setIsConfirming(false);
        close();
      },
    },
  };
}

/** Reports a form's dirty state; the form unmounts on close, which resets it. */
export function useReportDirty(
  isDirty: boolean,
  onDirtyChange?: (isDirty: boolean) => void,
) {
  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);
}
