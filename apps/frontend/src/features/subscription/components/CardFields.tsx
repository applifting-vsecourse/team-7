import { LogoApple } from "@gravity-ui/icons";
import { Button, Separator } from "@heroui/react";
import type { Control } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { GoogleIcon } from "@/features/auth/components/GoogleIcon";
import {
  approvedCard,
  declinedCard,
  type PaymentFields,
} from "@/features/subscription/lib/payment";

import { PaymentInput } from "./PaymentInput";

export function CardFields({
  control,
  onWallet,
  pending,
}: {
  control: Control<PaymentFields>;
  onWallet: (method: "apple" | "google") => void;
  pending: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex gap-3">
        <Button
          type="button"
          className="hidden flex-1 lg:flex"
          variant="outline"
          isDisabled={pending}
          onPress={() => onWallet("apple")}
        >
          <LogoApple aria-hidden="true" />
          {t(($) => $.gateway.apple)}
        </Button>
        <Button
          type="button"
          className="flex-1 [&>svg]:size-4"
          variant="outline"
          isDisabled={pending}
          onPress={() => onWallet("google")}
        >
          <GoogleIcon />
          {t(($) => $.gateway.google)}
        </Button>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted">
        <Separator className="flex-1" />
        {t(($) => $.gateway.or)}
        <Separator className="flex-1" />
      </div>
      <div className="flex flex-col gap-1">
        <PaymentInput
          control={control}
          name="number"
          label={t(($) => $.gateway.number)}
          placeholder={approvedCard}
        />
        <p className="text-sm leading-5 text-muted">
          {t(($) => $.gateway.hint, { approvedCard, declinedCard })}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <PaymentInput
          control={control}
          name="expiry"
          label={t(($) => $.gateway.expiry)}
          placeholder={t(($) => $.gateway.expiryExample)}
        />
        <PaymentInput
          control={control}
          name="cvc"
          label={t(($) => $.gateway.cvc)}
          placeholder="123"
        />
      </div>
      <PaymentInput
        control={control}
        name="name"
        label={t(($) => $.gateway.name)}
        placeholder={t(($) => $.gateway.nameExample)}
      />
    </>
  );
}
