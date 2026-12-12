import {
  Alert,
  Button,
  Checkbox,
  Description,
  FieldError,
  Form,
  Label,
} from "@heroui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { SettingsSectionHeader } from "@/components/SettingsSectionHeader";
import { translateMessage } from "@/i18n/messages";

import { useUpdateUserSettings } from "@/features/settings/hooks/useUpdateUserSettings";
import {
  userSettingsSchema,
  type UserSettings,
} from "@/features/settings/schemas/userSettingsSchema";

export function SettingsForm({
  userId,
  settings,
}: {
  userId: string;
  settings: UserSettings;
}) {
  const { t } = useTranslation();
  const form = useForm<UserSettings>({
    resolver: zodResolver(userSettingsSchema),
    values: settings,
    resetOptions: { keepDirtyValues: true },
  });
  const mutation = useUpdateUserSettings(userId, form.reset);
  const isPending = mutation.isPending || form.formState.isSubmitting;
  return (
    <Form
      aria-labelledby="notifications-heading"
      validationBehavior="aria"
      className="flex w-full flex-col items-start gap-6"
      onSubmit={form.handleSubmit((values) => {
        if (!isPending) mutation.mutate(values);
      })}
    >
      <SettingsSectionHeader
        id="notifications-heading"
        title={t(($) => $.settings.notifications)}
        description={t(($) => $.settings.description)}
      />
      <Controller
        control={form.control}
        name="emailNotificationsEnabled"
        render={({ field, fieldState }) => (
          <Checkbox
            name={field.name}
            inputRef={field.ref}
            isSelected={field.value}
            onChange={(enabled) => {
              field.onChange(enabled);
              void form.handleSubmit((values) => mutation.mutate(values))();
            }}
            onBlur={field.onBlur}
            isInvalid={fieldState.invalid}
            isDisabled={isPending}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>{t(($) => $.settings.emailNotifications)}</Label>
            </Checkbox.Content>
            <Description>
              {t(($) => $.settings.emailNotificationsDescription)}
            </Description>
            <FieldError>
              {fieldState.error?.message
                ? translateMessage(t, fieldState.error.message)
                : undefined}
            </FieldError>
          </Checkbox>
        )}
      />
      {mutation.isError && (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t(($) => $.settings.saveError)}</Alert.Title>
          </Alert.Content>
        </Alert>
      )}
      {mutation.isError && (
        <Button
          type="submit"
          variant="secondary"
          isPending={isPending}
          isDisabled={isPending}
        >
          {t(($) => $.dogs.retry)}
        </Button>
      )}
    </Form>
  );
}
