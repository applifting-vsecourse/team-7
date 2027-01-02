import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";

import { useSession } from "@/features/auth/hooks/useSession";
import { useSharedVisit } from "@/features/sharing/hooks/useSharedVisit";

export function SharedFooter({
  token,
  preview,
}: {
  token: string;
  preview: boolean;
}) {
  const { user } = useSession();
  const click = useSharedVisit(token, preview);
  const { t } = useTranslation();
  return (
    <footer className="flex flex-col gap-4">
      <hr className="border-border" />
      <p className="flex flex-wrap items-center gap-x-1 text-sm leading-6">
        {t(($) => $.sharing.footerPrefix)}
        <Link
          className="text-accent underline"
          to={user ? ROUTES.overview : ROUTES.signup}
          onClick={user ? undefined : click}
        >
          {t(($) => $.gateway.brand)}
        </Link>
        {t(($) => $.sharing.footerSuffix)}
      </p>
    </footer>
  );
}
