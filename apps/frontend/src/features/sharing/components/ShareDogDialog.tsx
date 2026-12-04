import { useEffect, useState } from "react";
import {
  ArrowUpRightFromSquare,
  ChartLine,
  Copy,
  CopyCheck,
  Link as LinkIcon,
  LinkSlash,
  ListUl,
  Star,
} from "@gravity-ui/icons";
import {
  Alert,
  Avatar,
  Button,
  Input,
  Label,
  Link,
  Modal,
  TextField,
  toast,
} from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { initials } from "@/lib/initials";

import { useSession } from "@/features/auth/hooks/useSession";
import { DeleteDialog } from "@/features/disciplines/components/DeleteDialog";
import type { DogProfile } from "@/features/dogs/api/dogProfileQueryOptions";

import {
  createDogShare,
  type DogShare,
  dogShareQueryOptions,
  revokeDogShare,
  sharePath,
} from "../api/shareQueryOptions";

/**
 * Figma SH2 (no link yet), SH3 (link active), SH7b (archived dog) and SH10
 * (dog without a plan), plus the SH5 confirmation before the link is revoked.
 */
export function ShareDogDialog({
  dog,
  share,
  onClose,
}: {
  dog: DogProfile;
  share: DogShare | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  const queryKey = dogShareQueryOptions(user?.id, dog.id).queryKey;
  const archived = Boolean(dog.archivedAt);
  const [confirming, setConfirming] = useState(false);
  const create = useMutation({
    mutationFn: () => createDogShare(dog.id),
    onSuccess: (created) => client.setQueryData(queryKey, created),
  });
  const revoke = useMutation({
    mutationFn: () => revokeDogShare(dog.id),
    onSuccess: async () => {
      client.setQueryData(queryKey, null);
      setConfirming(false);
      onClose();
      // SH6: already confirmed, so no undo.
      toast.success(
        t(($) => $.sharing.stoppedToast),
        {
          description: t(($) => $.sharing.stoppedToastDescription),
        },
      );
      await client.invalidateQueries({ queryKey });
    },
  });
  const noPlan = dog.disciplines.every((item) => item.goalCount === 0);
  return (
    <>
      <Modal.Backdrop
        isOpen={!confirming}
        onOpenChange={(open) => {
          if (!open && !create.isPending) onClose();
        }}
        isDismissable={!create.isPending}
      >
        <Modal.Container scroll="outside">
          <Modal.Dialog className="sm:max-w-160">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading className="text-2xl font-semibold tracking-tight">
                {t(($) => $.sharing.dialogTitle, { name: dog.name })}
              </Modal.Heading>
            </Modal.Header>
            {share ? (
              <ActiveLink
                share={share}
                dogName={dog.name}
                archived={archived}
                dateFormatter={
                  new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
                    day: "numeric",
                    month: "numeric",
                    year: "numeric",
                  })
                }
              />
            ) : (
              <Modal.Body className="flex flex-col gap-4">
                <p className="text-base leading-7">
                  {t(($) => $.sharing.intro)}
                </p>
                <ul className="flex flex-col gap-3 text-base leading-7">
                  <li className="flex items-center gap-3">
                    <ChartLine
                      className="size-5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    {t(($) => $.sharing.itemDisciplines)}
                  </li>
                  <li className="flex items-center gap-3">
                    <ListUl
                      className="size-5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    {t(($) => $.sharing.itemExercises)}
                  </li>
                  <li className="flex items-center gap-3">
                    <Star
                      className="size-5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>
                      {t(($) => $.sharing.itemRatings)}{" "}
                      <strong className="font-semibold">
                        {t(($) => $.sharing.itemRatingsNotes)}
                      </strong>
                    </span>
                  </li>
                </ul>
                {user && (
                  <div className="flex items-center gap-3">
                    <Avatar size="md" aria-hidden="true">
                      <Avatar.Fallback>{initials(user.name)}</Avatar.Fallback>
                    </Avatar>
                    <div className="min-w-0 text-sm leading-6">
                      <p className="font-medium">{user.name}</p>
                      <p>{t(($) => $.sharing.handlerHint)}</p>
                    </div>
                  </div>
                )}
                {noPlan && (
                  <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>
                        {t(($) => $.sharing.noPlanTitle, { name: dog.name })}
                      </Alert.Title>
                      <Alert.Description className="text-foreground">
                        {t(($) => $.sharing.noPlanDescription)}
                      </Alert.Description>
                    </Alert.Content>
                  </Alert>
                )}
                <Alert status="default">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Title>
                      {t(($) => $.sharing.privacyTitle)}
                    </Alert.Title>
                    <Alert.Description>
                      {t(($) => $.sharing.privacyDescription)}
                    </Alert.Description>
                  </Alert.Content>
                </Alert>
                {create.isError && (
                  <p role="alert" className="text-sm text-danger">
                    {t(($) => $.sharing.createError)}
                  </p>
                )}
              </Modal.Body>
            )}
            <Modal.Footer className="flex-wrap">
              {share ? (
                <>
                  <Button
                    variant="danger-soft"
                    className="flex-auto sm:flex-none"
                    onPress={() => {
                      revoke.reset();
                      setConfirming(true);
                    }}
                  >
                    <LinkSlash className="size-4" aria-hidden="true" />
                    {t(($) => $.sharing.stop)}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-auto sm:flex-none"
                    onPress={onClose}
                  >
                    {t(($) => $.sharing.done)}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    className="flex-auto sm:flex-none"
                    isDisabled={create.isPending}
                    onPress={onClose}
                  >
                    {t(($) => $.sharing.close)}
                  </Button>
                  <Button
                    className="flex-auto sm:flex-none"
                    isPending={create.isPending}
                    isDisabled={create.isPending}
                    onPress={() => create.mutate()}
                  >
                    <LinkIcon className="size-4" aria-hidden="true" />
                    {t(($) => $.sharing.createLink)}
                  </Button>
                </>
              )}
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      {/* SH5: the kit's confirmation, like deleting. */}
      <DeleteDialog
        isOpen={confirming}
        onOpenChange={(open) => {
          if (!open) setConfirming(false);
        }}
        title={t(($) => $.sharing.stopTitle, { name: dog.name })}
        body={t(($) => $.sharing.stopBody)}
        affectedDogCount={0}
        showIrreversible={false}
        cancelLabel={t(($) => $.sharing.keep)}
        confirmLabel={t(($) => $.sharing.stop)}
        isPending={revoke.isPending}
        isError={revoke.isError}
        onConfirm={() => revoke.mutate()}
      />
    </>
  );
}

function ActiveLink({
  share,
  dogName,
  archived,
  dateFormatter,
}: {
  share: DogShare;
  dogName: string;
  archived: boolean;
  dateFormatter: Intl.DateTimeFormat;
}) {
  const { t } = useTranslation();
  const path = sharePath(share.token);
  const url = new URL(path, window.location.origin).href;
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (copy !== "copied") return;
    const timer = window.setTimeout(() => setCopy("idle"), 3000);
    return () => window.clearTimeout(timer);
  }, [copy]);
  return (
    <Modal.Body className="flex flex-col gap-4 pt-3">
      <div className="flex flex-col gap-2">
        <TextField isReadOnly value={url.replace(/^https?:\/\//, "")}>
          <Label>{t(($) => $.sharing.linkLabel)}</Label>
          <div className="flex items-center gap-2">
            <Input
              className="min-w-0 flex-1"
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              className="shrink-0"
              onPress={() => {
                navigator.clipboard.writeText(url).then(
                  () => setCopy("copied"),
                  () => setCopy("failed"),
                );
              }}
            >
              {copy === "copied" ? (
                <CopyCheck className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copy === "copied"
                ? t(($) => $.sharing.copied)
                : t(($) => $.sharing.copy)}
            </Button>
          </div>
        </TextField>
        {copy === "failed" && (
          <p role="alert" className="text-sm text-danger">
            {t(($) => $.sharing.copyError)}
          </p>
        )}
        <span className="sr-only" aria-live="polite">
          {copy === "copied" ? t(($) => $.sharing.copied) : ""}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-6">
        <span>
          {t(($) => $.sharing.createdOn, {
            date: dateFormatter.format(new Date(share.createdAt)),
          })}
        </span>
        <Link href={path} target="_blank" rel="noreferrer">
          {t(($) => $.sharing.openPreview)}
          <Link.Icon className="ms-0.5 size-2.5 opacity-60">
            <ArrowUpRightFromSquare />
          </Link.Icon>
        </Link>
      </div>
      <Alert status="default">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>
            {archived
              ? t(($) => $.sharing.archivedTitle, { name: dogName })
              : t(($) => $.sharing.activeTitle)}
          </Alert.Title>
          <Alert.Description>
            {archived
              ? t(($) => $.sharing.archivedDescription)
              : t(($) => $.sharing.activeDescription)}
          </Alert.Description>
        </Alert.Content>
      </Alert>
    </Modal.Body>
  );
}
