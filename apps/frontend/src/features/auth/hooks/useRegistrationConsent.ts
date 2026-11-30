import { useRef, useState } from "react";

export function useRegistrationConsent() {
  const [accepted, setAccepted] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  return {
    accepted,
    invalid,
    ref,
    setAccepted: (value: boolean) => {
      setAccepted(value);
      if (value) setInvalid(false);
    },
    validate: () => {
      if (accepted) return true;
      setInvalid(true);
      ref.current?.querySelector<HTMLInputElement>("input")?.focus();
      return false;
    },
  };
}

export type RegistrationConsentState = ReturnType<
  typeof useRegistrationConsent
>;
