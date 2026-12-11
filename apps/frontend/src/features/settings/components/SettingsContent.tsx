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
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { translateMessage } from "@/i18n/messages";

import { userSettingsQueryOptions } from "@/features/settings/api/userSettingsQueryOptions";
import {
  userSettingsSchema,
  type UserSettings,
} from "@/features/settings/schemas/userSettingsSchema";

import { useUpdateUserSettings } from "../hooks/useUpdateUserSettings";
import { SettingsSectionHeader } from "./SettingsSectionHeader";

export function SettingsContent({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const query = useQuery(userSettingsQueryOptions(userId));
  if (query.isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.settings.loading)}
      </p>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.settings.loadError)}
        </p>
        <Button variant="secondary" onPress={() => void query.refetch()}>
          {t(($) => $.dogs.retry)}
        </Button>
      </div>
    );
  }
  return <SettingsForm userId={userId} settings={query.data} />;
}

function SettingsForm({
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
