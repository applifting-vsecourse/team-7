import { ChartLine, ListUl, Star } from "@gravity-ui/icons";
import { Alert, Avatar, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { initials } from "@/lib/initials";

import { useSession } from "@/features/auth/hooks/useSession";

/** Figma SH2 and SH10: what sharing shows, before a link exists. */
export function ShareIntro({
  dogName,
  noPlan,
  isError,
}: {
  dogName: string;
  noPlan: boolean;
  isError: boolean;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  return (
    <Modal.Body className="flex flex-col gap-4">
      <p className="text-base leading-7">{t(($) => $.sharing.intro)}</p>
      <ul className="flex flex-col gap-3 text-base leading-7">
        <li className="flex items-center gap-3">
          <ChartLine
            className="size-5 shrink-0 text-accent"
            aria-hidden="true"
          />
          {t(($) => $.sharing.itemDisciplines)}
        </li>
        <li className="flex items-center gap-3">
          <ListUl className="size-5 shrink-0 text-accent" aria-hidden="true" />
          {t(($) => $.sharing.itemExercises)}
        </li>
        <li className="flex items-center gap-3">
          <Star className="size-5 shrink-0 text-accent" aria-hidden="true" />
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
              {t(($) => $.sharing.noPlanTitle, { name: dogName })}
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
          <Alert.Title>{t(($) => $.sharing.privacyTitle)}</Alert.Title>
          <Alert.Description>
            {t(($) => $.sharing.privacyDescription)}
          </Alert.Description>
        </Alert.Content>
      </Alert>
      {isError && (
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.sharing.createError)}
        </p>
      )}
    </Modal.Body>
  );
}
