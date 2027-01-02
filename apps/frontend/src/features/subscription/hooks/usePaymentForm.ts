import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { PaymentMethod } from "@/entities/subscription/api/subscriptionQueryOptions";
import { useReportDirty } from "@/hooks/useDiscardGuard";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  declinedCard,
  paymentSchema,
  type PaymentOrder,
} from "@/features/subscription/lib/payment";

export type PaymentFormProps = {
  order: PaymentOrder;
  pending: boolean;
  failed: boolean;
  onPay: (method: PaymentMethod) => void;
  setIsDirty: (dirty: boolean) => void;
};
export function usePaymentForm({
  order,
  pending,
  failed,
  onPay,
  setIsDirty,
}: PaymentFormProps) {
  const { user } = useSession();
  const [card, setCard] = useState(true);
  const [result, setResult] = useState<PaymentMethod | "decline" | null>(null);
  const [declined, setDeclined] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  const form = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      number: "",
      expiry: "",
      cvc: "",
      name: "",
      email: user?.email ?? "",
      consent: false,
    },
    disabled: pending,
  });
  const { control } = form;
  useReportDirty(form.formState.isDirty, setIsDirty);
  const complete = useEffectEvent(() => {
    setResult(null);
    if (Date.now() >= order.expires || pending) return;
    if (result === "decline") setDeclined(true);
    else if (result) onPay(result);
  });
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => complete(), 2000);
    return () => clearTimeout(timer);
  }, [result]);
  useEffect(() => {
    if (!result && (declined || failed)) alert.current?.focus();
  }, [declined, failed, result]);
  const alternative = async (method: Exclude<PaymentMethod, "card">) => {
    if (await form.trigger(["email", "consent"], { shouldFocus: true })) {
      setDeclined(false);
      setResult(method);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || result) return;
    setDeclined(false);
    if (card) {
      void form.handleSubmit((data) =>
        setResult(data.number === declinedCard ? "decline" : "card"),
      )(event);
    } else void alternative("bank");
  };
  return {
    control,
    alert,
    card,
    declined,
    verifying: !!result,
    cancelVerification: () => setResult(null),
    submit,
    alternative,
    selectMethod: (key: React.Key) => {
      setCard(key === "card");
      setDeclined(false);
      form.clearErrors();
    },
  };
}
