import { Eye } from "@gravity-ui/icons";
import { Avatar, buttonVariants } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { DogAvatar } from "@/entities/dog/components/DogAvatar";
import { initials } from "@/lib/initials";

import {
  type SharedDog,
  sharedAvatarUrl,
} from "@/features/sharing/api/shareQueryOptions";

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
