import type { KeyboardEvent } from "react";
import { Description, Input, Label, TextArea, TextField } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  CANCELLATION_DETAIL_MAX,
  type CancellationReason,
} from "@/entities/subscription/cancellation";

// The radio group moves the selection on arrow keys; the fields sit inside it
// under their option, so they keep those keys for the caret. Other keys
// (Escape, Tab) still reach the dialog.
const keepArrowKeys = (event: KeyboardEvent<HTMLElement>) => {
  if (event.key.startsWith("Arrow")) event.stopPropagation();
};

type Props = {
  reason: CancellationReason;
  value: string;
  onChange: (text: string) => void;
  isDisabled: boolean;
};

/** The free-text field of a picked reason (Figma S11b, S11c), if it has one. */
export function CancelReasonDetail({ reason, ...props }: Props) {
  const { t } = useTranslation();
  const field = { ...props, maxLength: CANCELLATION_DETAIL_MAX };
  if (reason === "missing_feature") {
    return (
      <TextField {...field} className="mt-2">
        <Label>
          {t(($) => $.subscription.cancelReason.missingFeatureLabel)}
        </Label>
        <Input
          onKeyDown={keepArrowKeys}
          placeholder={t(
            ($) => $.subscription.cancelReason.missingFeaturePlaceholder,
          )}
        />
      </TextField>
    );
  }
  if (reason === "other") {
    return (
      <TextField {...field} className="mt-2">
        <Label>{t(($) => $.subscription.cancelReason.otherLabel)}</Label>
        <TextArea
          onKeyDown={keepArrowKeys}
          rows={4}
          placeholder={t(($) => $.subscription.cancelReason.otherPlaceholder)}
        />
        <Description>
          {t(($) => $.subscription.cancelReason.count, {
            count: props.value.length,
            max: CANCELLATION_DETAIL_MAX,
          })}
        </Description>
      </TextField>
    );
  }
  return null;
}
