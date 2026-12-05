import { buttonVariants } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";

import { useSession } from "@/features/auth/hooks/useSession";

import { SharedLayout } from "./SharedLayout";
import { SharedState } from "./SharedState";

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
