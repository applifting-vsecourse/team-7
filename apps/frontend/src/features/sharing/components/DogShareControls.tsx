import { type ReactNode, useState } from "react";
import { Link as LinkIcon } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";
import type { DogShareSlots } from "@/entities/dog/DogShareSlots";

import { useSession } from "@/features/auth/hooks/useSession";
import { dogShareQueryOptions } from "@/features/sharing/api/shareQueryOptions";

import { ShareDogDialog } from "./ShareDogDialog";

/**
 * The dog profile's sharing controls. The route hands the chip and button to
 * the profile, so `dogs` doesn't depend on `sharing`; the dialog renders here.
 */
export function DogShareControls({
  dog,
  children,
}: {
  dog: DogProfile;
  children: (share: DogShareSlots) => ReactNode;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  // "Spravovat sdílení" on the shared page (SH8b) opens the dialog.
  const openShare = useSearch({
    strict: false,
    select: (search) => search.share,
  });
  const [isOpen, setIsOpen] = useState(Boolean(openShare));
  const navigate = useNavigate();
  const close = () => {
    setIsOpen(false);
    // Drop ?share so a reload or Back doesn't reopen the dialog.
    if (openShare) {
      void navigate({
        to: ".",
        search: (prev) => ({ ...prev, share: undefined }),
        replace: true,
      });
    }
  };
  const share = useQuery(dogShareQueryOptions(user?.id, dog.id));
  const archived = Boolean(dog.archivedAt);

  return (
    <>
      {children({
        isShared: Boolean(share.data),
        // SH7: on an archived dog the chip is the way to the link.
        chip: share.data ? (
          <Button variant="secondary" size="sm" onPress={() => setIsOpen(true)}>
            <LinkIcon className="size-3" aria-hidden="true" />
            {t(($) => $.sharing.sharedChip)}
          </Button>
        ) : null,
        // An archived dog gets no new link (SH7).
        button: archived ? null : (
          <Button
            variant="outline"
            className="flex-1 md:flex-none"
            isDisabled={share.isPending}
            onPress={() => setIsOpen(true)}
          >
            <LinkIcon className="size-4" aria-hidden="true" />
            {t(($) => $.sharing.share)}
          </Button>
        ),
      })}
      {/* If the link couldn't be loaded, creating one returns the existing link. */}
      {isOpen && !share.isPending && !(archived && !share.data) && (
        <ShareDogDialog dog={dog} share={share.data ?? null} onClose={close} />
      )}
    </>
  );
}
