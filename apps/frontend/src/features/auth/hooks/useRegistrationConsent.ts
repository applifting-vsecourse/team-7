import { useId, useState } from "react";

export function useRegistrationConsent() {
  const [accepted, setAccepted] = useState(false);
  const [invalid, setInvalid] = useState(false);
  // An id, not a ref: a ref in the returned state trips react(refs) on render.
  const id = useId();
  return {
    accepted,
    invalid,
    id,
    setAccepted: (value: boolean) => {
      setAccepted(value);
      if (value) setInvalid(false);
    },
    validate: () => {
      if (accepted) return true;
      setInvalid(true);
      document
        .getElementById(id)
        ?.querySelector<HTMLInputElement>("input")
        ?.focus();
      return false;
    },
  };
}

export type RegistrationConsentState = ReturnType<
  typeof useRegistrationConsent
>;
