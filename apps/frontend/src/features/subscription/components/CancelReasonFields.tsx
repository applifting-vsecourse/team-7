import { Fragment, type KeyboardEvent } from "react";
import {
  Description,
  Input,
  Label,
  Radio,
  RadioGroup,
  TextArea,
  TextField,
} from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  CANCELLATION_DETAIL_MAX,
  cancellationReasons,
  reasonLabelKeys,
  type Cancellation,
  type CancellationReason,
} from "@/entities/subscription/cancellation";

// The radio group moves the selection on arrow keys; the fields sit inside it
// under their option, so they keep those keys for the caret. Other keys
// (Escape, Tab) still reach the dialog.
const keepArrowKeys = (event: KeyboardEvent<HTMLElement>) => {
  if (event.key.startsWith("Arrow")) event.stopPropagation();
};

type Props = {
  value: Cancellation;
  onChange: (next: Cancellation) => void;
  isDisabled: boolean;
};

/**
 * The optional "why are you cancelling Plus?" question (#196, Figma S11a–c).
 * Missing feature and another reason open a text field under the picked option.
 */
export function CancelReasonFields({ value, onChange, isDisabled }: Props) {
  const { t } = useTranslation();
  const detail = (reason: CancellationReason) => {
    const field = {
      isDisabled,
      maxLength: CANCELLATION_DETAIL_MAX,
      value: value.detail,
      onChange: (text: string) => onChange({ ...value, detail: text }),
    };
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
              count: value.detail.length,
              max: CANCELLATION_DETAIL_MAX,
            })}
          </Description>
        </TextField>
      );
    }
    return null;
  };

  return (
    <RadioGroup
      value={value.reason}
      onChange={(reason) =>
        onChange({ reason: reason as CancellationReason, detail: "" })
      }
      isDisabled={isDisabled}
      className="mt-2"
    >
      <Label>{t(($) => $.subscription.cancelReason.label)}</Label>
      {cancellationReasons.map((reason) => {
        const field = value.reason === reason ? detail(reason) : null;
        return (
          <Fragment key={reason}>
            <Radio value={reason}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {t(($) => $.subscription.cancelReason[reasonLabelKeys[reason]])}
              </Radio.Content>
            </Radio>
            {field}
          </Fragment>
        );
      })}
    </RadioGroup>
  );
}
