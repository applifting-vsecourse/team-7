import { useId, useState } from "react";
import { Alert, Button, Checkbox, Label, Link, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { RegistrationConsentState } from "@/features/auth/hooks/useRegistrationConsent";

export function RegistrationConsent({
  consent,
  isDisabled,
}: {
  consent: RegistrationConsentState;
  isDisabled?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const errorId = useId();
  return (
    <>
      <div ref={consent.ref}>
        <Checkbox
          name="consent"
          isSelected={consent.accepted}
          onChange={consent.setAccepted}
          isInvalid={consent.invalid}
          isDisabled={isDisabled}
          validationBehavior="aria"
          aria-describedby={consent.invalid ? errorId : undefined}
        >
          <Checkbox.Content className="items-start gap-3 text-sm font-medium">
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>
              {t(($) => $.auth.consent.prefix)}{" "}
              <Link
                className="text-sm font-medium text-inherit underline"
                onPress={() => setOpen(true)}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
              >
                {t(($) => $.auth.consent.link)}
              </Link>
            </Label>
          </Checkbox.Content>
        </Checkbox>
      </div>
      {consent.invalid ? (
        <Alert
          id={errorId}
          status="danger"
          role="alert"
          className="bg-danger-soft"
        >
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t(($) => $.auth.consent.errorTitle)}</Alert.Title>
            <Alert.Description>
              {t(($) => $.auth.consent.errorDescription)}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container size="md" scroll="outside">
          <Modal.Dialog className="bg-background">
            <Modal.Header>
              <Modal.Heading className="text-2xl font-semibold tracking-tight">
                {t(($) => $.auth.consent.title)}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="space-y-6 leading-7">
              <p>{t(($) => $.auth.consent.intro)}</p>
              <section className="space-y-1">
                <h3 className="text-lg font-semibold tracking-tight">
                  {t(($) => $.auth.consent.dataTitle)}
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>{t(($) => $.auth.consent.identityData)}</li>
                  <li>{t(($) => $.auth.consent.trainingData)}</li>
                  <li>{t(($) => $.auth.consent.videoData)}</li>
                  <li>{t(($) => $.auth.consent.billingData)}</li>
                </ul>
              </section>
              <section className="space-y-1">
                <h3 className="text-lg font-semibold tracking-tight">
                  {t(($) => $.auth.consent.purposeTitle)}
                </h3>
                <p>{t(($) => $.auth.consent.purpose)}</p>
              </section>
              <section className="space-y-1">
                <h3 className="text-lg font-semibold tracking-tight">
                  {t(($) => $.auth.consent.retentionTitle)}
                </h3>
                <p>{t(($) => $.auth.consent.retention)}</p>
              </section>
              <section className="space-y-1">
                <h3 className="text-lg font-semibold tracking-tight">
                  {t(($) => $.auth.consent.rightsTitle)}
                </h3>
                <p>{t(($) => $.auth.consent.rights)}</p>
              </section>
              <p className="text-sm text-muted">
                {t(($) => $.auth.consent.meta)}
              </p>
            </Modal.Body>
            <Modal.Footer className="flex-wrap">
              <Button
                slot="close"
                variant="secondary"
                className="flex-auto sm:flex-none"
              >
                {t(($) => $.auth.consent.close)}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
