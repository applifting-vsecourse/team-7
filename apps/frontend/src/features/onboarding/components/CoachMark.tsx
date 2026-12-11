import { CloseButton, Popover } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { TourBubble } from "@/features/onboarding/lib/tourSpotlight";
/** Figma "Coach Mark" (662:29645): step, title, text, Skip / Back / Next. */
export function CoachMark({ label, title, body, onClose, footer }: TourBubble) {
  const { t } = useTranslation();
  return (
    <Popover.Dialog className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-xs leading-5 text-muted">{label}</p>
        <CloseButton
          aria-label={t(($) => $.onboarding.close)}
          onPress={onClose}
        />
      </div>
      <Popover.Heading className="text-xl leading-7 font-semibold tracking-tight">
        {title}
      </Popover.Heading>
      <div className="flex flex-col gap-2 text-sm leading-6 text-muted">
        {body}
      </div>
      <div className="flex items-center gap-2 pt-2">{footer}</div>
    </Popover.Dialog>
  );
}
