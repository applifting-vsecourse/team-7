import type { ReactNode } from "react";
import { ArrowLeft, CircleExclamation, Eye } from "@gravity-ui/icons";
import {
  Avatar,
  Button,
  buttonVariants,
  Link as KitLink,
  Skeleton,
} from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { HTTPError } from "ky";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { LanguageSwitcher } from "@/components/Header/LanguageSwitcher";
import Layout from "@/components/Layout";
import { initials } from "@/lib/initials";
import { cn } from "@/lib/utils";

import { useSession } from "@/features/auth/hooks/useSession";
import { DogAvatar } from "@/features/dogs/components/DogAvatar";

import { type SharedDog, sharedAvatarUrl } from "../api/shareQueryOptions";

export const isNotFound = (error: unknown) =>
  error instanceof HTTPError && error.response.status === 404;

/**
 * Figma SH4 "Layout": the app chrome without navigation. A signed-in visitor
 * gets a way back (SH8), the owner a way back to the dog (SH8b).
 */
export function SharedLayout({
  title,
  viewer,
  children,
}: {
  title?: string;
  viewer?: SharedDog["viewer"];
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const back =
    viewer?.isOwner && viewer.dogId ? (
      <Link
        to="/dogs/$dogId"
        params={{ dogId: viewer.dogId }}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t(($) => $.sharing.backToDog)}
      </Link>
    ) : user ? (
      // Phones reach the app through the avatar menu (SH8 mobile).
      <Link
        to={ROUTES.overview}
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "hidden md:inline-flex",
        )}
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t(($) => $.sharing.backToApp)}
      </Link>
    ) : null;
  return (
    <Layout
      title={title}
      showMenu={Boolean(user)}
      headerActions={
        <>
          {back}
          <LanguageSwitcher />
        </>
      }
      className="items-stretch px-2 pb-4 md:px-4"
    >
      <section className="flex min-w-0 flex-1 justify-center rounded-3xl bg-surface px-4 pt-4 pb-5 md:px-6 md:pt-5 md:pb-6">
        <div className="flex w-full max-w-shared min-w-0 flex-col gap-10">
          {children}
        </div>
      </section>
    </Layout>
  );
}

/**
 * Figma "Identity ribbon": says the page is a read-only record and who shares
 * it. It sticks under the header; once the dog's header scrolls away the dog
 * moves into it (SH8). The owner sees it as a preview (SH8b).
 */
export function SharedRibbon({
  token,
  data,
  showDog = false,
}: {
  token: string;
  data: SharedDog;
  showDog?: boolean;
}) {
  const { t } = useTranslation();
  const { viewer, handler, dog } = data;
  return (
    // The surface behind the translucent ribbon hides content scrolling under it.
    <div className="sticky top-16 z-30 -mx-1 bg-surface px-1">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-accent-soft px-3 py-2">
        {showDog ? (
          <div className="flex min-w-0 items-center gap-2 text-sm leading-6">
            <DogAvatar
              src={sharedAvatarUrl(token, dog.avatarVersion)}
              className="size-7"
            />
            <span className="truncate font-medium">{dog.name}</span>
          </div>
        ) : (
          <p className="flex min-w-0 items-center gap-2 text-sm leading-6 font-medium">
            <Eye className="size-4 shrink-0 text-accent" aria-hidden="true" />
            {viewer.isOwner
              ? t(($) => $.sharing.previewRibbon)
              : t(($) => $.sharing.readOnlyRibbon)}
          </p>
        )}
        {viewer.isOwner && viewer.dogId ? (
          <Link
            to="/dogs/$dogId"
            params={{ dogId: viewer.dogId }}
            search={{ share: true }}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            {t(($) => $.sharing.manage)}
          </Link>
        ) : (
          <p className="flex items-center gap-2 text-sm leading-6">
            {t(($) => $.sharing.sharedBy)}
            <Avatar size="sm" className="size-7" aria-hidden="true">
              <Avatar.Fallback className="text-xs">
                {initials(handler.name)}
              </Avatar.Fallback>
            </Avatar>
            <span className="font-medium">{handler.name}</span>
            {showDog && (
              <Eye className="size-4 shrink-0 text-accent" aria-hidden="true" />
            )}
          </p>
        )}
      </div>
    </div>
  );
}

export function SharedFooter() {
  const { t } = useTranslation();
  return (
    <footer className="flex flex-col gap-4">
      <hr className="border-border" />
      <p className="flex flex-wrap items-center gap-x-1 text-sm leading-6">
        {t(($) => $.sharing.footerPrefix)}
        <KitLink href="/">TrainLoop</KitLink>
        {t(($) => $.sharing.footerSuffix)}
      </p>
    </footer>
  );
}

/** Figma "State container": an icon badge, a heading and one sentence. */
export function SharedState({
  icon,
  title,
  description,
  action,
  headingLevel: Heading = "h2",
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  headingLevel?: "h1" | "h2";
}) {
  return (
    <div className="flex animate-enter flex-col items-center gap-3 rounded-3xl bg-background px-6 py-8 text-center md:px-12">
      {icon && (
        <span className="mb-5 flex size-16 items-center justify-center rounded-full bg-default text-muted">
          {icon}
        </span>
      )}
      <Heading className="text-2xl font-semibold tracking-tight">
        {title}
      </Heading>
      <p className="max-w-prose text-base leading-7">{description}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/** SH9: unknown, revoked and deleted links look alike, a plain 404. */
export function SharedNotFound() {
  const { t } = useTranslation();
  const { user } = useSession();
  return (
    <SharedLayout title={t(($) => $.sharing.notFoundTitle)}>
      <div className="flex flex-1 items-center justify-center py-10">
        <SharedState
          headingLevel="h1"
          title={t(($) => $.sharing.notFoundTitle)}
          description={t(($) => $.sharing.notFoundDescription)}
          action={
            <Link
              to={user ? ROUTES.overview : ROUTES.home}
              className={buttonVariants()}
            >
              {t(($) => $.sharing.backHome)}
            </Link>
          }
        />
      </div>
    </SharedLayout>
  );
}

/** SH11: network or server error; the page can be loaded again. */
export function SharedError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <SharedLayout>
      <div className="flex flex-1 items-center justify-center py-10">
        <SharedState
          headingLevel="h1"
          icon={<CircleExclamation className="size-8" aria-hidden="true" />}
          title={t(($) => $.sharing.errorTitle)}
          description={t(($) => $.sharing.errorDescription)}
          action={<Button onPress={onRetry}>{t(($) => $.dogs.retry)}</Button>}
        />
      </div>
    </SharedLayout>
  );
}

/** SH11: the skeleton keeps SH4's shape, so nothing jumps once it loads. */
export function SharedSkeleton() {
  const { t } = useTranslation();
  return (
    <SharedLayout>
      <div role="status" className="flex flex-col gap-10">
        <span className="sr-only">{t(($) => $.sharing.loading)}</span>
        <Skeleton className="h-11 rounded-2xl" />
        <div className="flex items-center gap-6">
          <Skeleton className="size-20 shrink-0 rounded-full md:size-24" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-9 w-2/5 rounded-lg" />
            <Skeleton className="h-4 w-3/5 rounded-lg" />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <Skeleton className="size-12 rounded-full" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-12 rounded-lg" />
                <Skeleton className="h-4 w-24 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-1/3 rounded-lg" />
          <Skeleton className="h-4 w-1/2 rounded-lg" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </div>
    </SharedLayout>
  );
}
