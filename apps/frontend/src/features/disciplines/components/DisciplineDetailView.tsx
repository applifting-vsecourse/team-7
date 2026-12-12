import { Button } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";

import { useSession } from "@/features/auth/hooks/useSession";
import { useDiscipline } from "@/features/disciplines/hooks/useDiscipline";

import { DisciplineContent } from "./DisciplineContent";

export function DisciplineDetailView({
  disciplineId,
}: {
  disciplineId: string;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const { data, isPending, isError, error, refetch } = useDiscipline(
    user?.id,
    disciplineId,
  );

  if (isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.disciplines.detailLoading)}
      </p>
    );
  }

  if (isError) {
    const notFound = error.response?.status === 404;
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-sm text-danger">
          {notFound
            ? t(($) => $.disciplines.notFound)
            : t(($) => $.disciplines.detailLoadError)}
        </p>
        {notFound ? (
          <Link to={ROUTES.disciplines} className="text-sm text-accent">
            {t(($) => $.navigation.disciplines)}
          </Link>
        ) : (
          <Button variant="secondary" size="sm" onPress={() => void refetch()}>
            {t(($) => $.disciplines.retry)}
          </Button>
        )}
      </div>
    );
  }

  return <DisciplineContent discipline={data} />;
}
