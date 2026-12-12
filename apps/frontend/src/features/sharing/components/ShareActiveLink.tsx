import { useEffect, useState } from "react";
import { ArrowUpRightFromSquare, Copy, CopyCheck } from "@gravity-ui/icons";
import {
  Alert,
  Button,
  Input,
  Label,
  Link,
  Modal,
  TextField,
} from "@heroui/react";
import { useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import {
  type DogShare,
  sharePath,
} from "@/features/sharing/api/shareQueryOptions";

export function ShareActiveLink({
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
  // The owner's preview keeps their language; the copied link doesn't.
  const lng = useSearch({ strict: false, select: (search) => search.lng });
  const previewHref = lng ? `${path}?lng=${encodeURIComponent(lng)}` : path;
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
        <Link href={previewHref} target="_blank" rel="noreferrer">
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
