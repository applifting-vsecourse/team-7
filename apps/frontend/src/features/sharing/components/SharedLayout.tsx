import type { ReactNode } from "react";
import { ArrowLeft } from "@gravity-ui/icons";
import { buttonVariants } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { LanguageSwitcher } from "@/components/Header/LanguageSwitcher";
import Layout from "@/components/Layout";
import { cn } from "@/lib/utils";

import { useSession } from "@/features/auth/hooks/useSession";
import { type SharedDog } from "@/features/sharing/api/shareQueryOptions";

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
