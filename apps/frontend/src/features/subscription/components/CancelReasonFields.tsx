import { Fragment, useRef } from "react";
import { Button, Label, Radio, RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  cancellationReasons,
  noReason,
  reasonLabelKeys,
  type Cancellation,
  type CancellationReason,
} from "@/entities/subscription/cancellation";

import { CancelReasonDetail } from "./CancelReasonDetail";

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
  const groupRef = useRef<HTMLDivElement>(null);
  const clear = () => {
    // The button disappears with the answer, so hand its focus to the question.
    groupRef.current?.querySelector("input")?.focus();
    onChange(noReason);
  };

  return (
    <div className="mt-2 flex flex-col items-start gap-3">
      <RadioGroup
        ref={groupRef}
        value={value.reason}
        onChange={(reason) =>
          onChange({ reason: reason as CancellationReason, detail: "" })
        }
        isDisabled={isDisabled}
        className="w-full"
      >
        <Label>{t(($) => $.subscription.cancelReason.label)}</Label>
        {cancellationReasons.map((reason) => (
          <Fragment key={reason}>
            <Radio value={reason}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {t(($) => $.subscription.cancelReason[reasonLabelKeys[reason]])}
              </Radio.Content>
            </Radio>
            {value.reason === reason && (
              <CancelReasonDetail
                reason={reason}
                value={value.detail}
                onChange={(detail) => onChange({ ...value, detail })}
                isDisabled={isDisabled}
              />
            )}
          </Fragment>
        ))}
      </RadioGroup>
      {value.reason && (
        <Button
          variant="tertiary"
          size="sm"
          isDisabled={isDisabled}
          onPress={clear}
        >
          {t(($) => $.subscription.cancelReason.clear)}
        </Button>
      )}
    </div>
  );
}
