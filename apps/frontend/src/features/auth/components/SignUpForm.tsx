import { useRef } from "react";
import { ArrowRotateRight } from "@gravity-ui/icons";
import {
  Alert,
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
} from "@heroui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { keyFromSelector } from "i18next";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { PasswordInput } from "@/components/PasswordInput";
import {
  messageSelectors,
  translateMessage,
  type TranslationSelector,
} from "@/i18n/messages";

import { RegistrationConsent } from "@/features/auth/components/RegistrationConsent";
import {
  useRegistrationConsent,
  type RegistrationConsentState,
} from "@/features/auth/hooks/useRegistrationConsent";
import { passwordWithConfirmationSchema } from "@/features/auth/lib/password-schema";

const schema = passwordWithConfirmationSchema.safeExtend({
  email: z
    .string()
    .trim()
    .min(1, keyFromSelector(messageSelectors.emailRequired))
    .email(keyFromSelector(messageSelectors.emailInvalid)),
  name: z
    .string()
    .trim()
    .min(1, keyFromSelector(messageSelectors.nameRequired)),
});

type FormValues = z.infer<typeof schema>;

const fields = [
  {
    name: "name",
    label: (($) => $.auth.fields.name) satisfies TranslationSelector,
    autoComplete: "name",
    type: "text",
  },
  {
    name: "email",
    label: (($) => $.auth.fields.email) satisfies TranslationSelector,
    autoComplete: "email",
    type: "email",
  },
  {
    name: "password",
    label: (($) => $.auth.fields.password) satisfies TranslationSelector,
    autoComplete: "new-password",
    type: "password",
  },
  {
    name: "passwordConfirmation",
    label: (($) => $.auth.fields.confirmPassword) satisfies TranslationSelector,
    autoComplete: "new-password",
    type: "password",
  },
] as const;

const requiredFields = new Set<string>(["name", "email"]);

type SignUpFormProps = {
  isLoading: boolean;
  consent?: RegistrationConsentState;
  errorMessage?: string | null;
  onSubmit: (values: FormValues) => void | Promise<void>;
};

export function SignUpForm({
  isLoading,
  consent: sharedConsent,
  errorMessage,
  onSubmit,
}: SignUpFormProps) {
  const { t } = useTranslation();
  const submitting = useRef(false);
  const localConsent = useRegistrationConsent();
  const consent = sharedConsent ?? localConsent;
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      name: "",
      password: "",
      passwordConfirmation: "",
    },
  });
  const isPending = isLoading || form.formState.isSubmitting;

  return (
    <Form
      validationBehavior="aria"
      onSubmit={(event) => {
        if (!consent.validate()) {
          event.preventDefault();
          return;
        }
        return form.handleSubmit(async (values) => {
          if (submitting.current || isLoading) return;
          submitting.current = true;
          try {
            await onSubmit(values);
          } finally {
            submitting.current = false;
          }
        })(event);
      }}
      className="space-y-4"
    >
      {errorMessage ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{translateMessage(t, errorMessage)}</Alert.Title>
          </Alert.Content>
        </Alert>
      ) : null}
      {fields.map(({ name, label, autoComplete, type }) => (
        <Controller
          key={name}
          control={form.control}
          name={name}
          render={({ field: { ref, ...field }, fieldState }) => (
            <TextField
              {...field}
              type={type}
              isRequired={requiredFields.has(name)}
              isInvalid={fieldState.invalid}
              isDisabled={isPending}
              fullWidth
            >
              <Label>{t(label)}</Label>
              {type === "password" ? (
                <PasswordInput ref={ref} autoComplete={autoComplete} />
              ) : (
                <Input
                  ref={ref}
                  autoComplete={autoComplete}
                  placeholder={
                    name === "email"
                      ? t(($) => $.auth.fields.emailPlaceholder)
                      : undefined
                  }
                />
              )}
              {name === "password" ? (
                <Description>
                  {t(($) => $.auth.fields.passwordHint)}
                </Description>
              ) : null}
              <FieldError>
                {fieldState.error?.message
                  ? translateMessage(t, fieldState.error.message)
                  : undefined}
              </FieldError>
            </TextField>
          )}
        />
      ))}
      <RegistrationConsent consent={consent} isDisabled={isPending} />
      <Button
        type="submit"
        size="lg"
        fullWidth
        isPending={isPending}
        isDisabled={isPending}
      >
        {isPending ? (
          <ArrowRotateRight className="size-4 animate-spin" />
        ) : null}
        {t(($) => $.auth.createAccount)}
      </Button>
    </Form>
  );
}
