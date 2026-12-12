import { type ComponentType, useState } from "react";
import { Accordion, Button, toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { useCopyCatalogDiscipline } from "@/entities/discipline/hooks/useCopyCatalogDiscipline";
import {
  type DisciplineItem,
  useDisciplineGroups,
} from "@/entities/discipline/hooks/useDisciplineGroups";
import { useDogs } from "@/entities/dog/hooks/useDogs";

import { useSession } from "@/features/auth/hooks/useSession";

import { DogPickDialog } from "./AddToDogDialog";
import { DisciplineTile } from "./DisciplineTile";
import { GroupTrigger } from "./GroupTrigger";

/**
 * Every discipline the handler can train, ready-made and their own, in one
 * list by area (#14). Every area starts collapsed, so the page opens calm;
 * the header says what is trained in it.
 */
export function DisciplineList({
  AssignToDog,
}: {
  AssignToDog: ComponentType<{
    dogId: string;
    disciplineId: string;
    onClose: () => void;
  }>;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const navigate = useNavigate();
  const disciplines = useDisciplineGroups();
  const dogs = (useDogs(user?.id).data ?? []).filter((dog) => !dog.locked);
  const copy = useCopyCatalogDiscipline();
  const [picking, setPicking] = useState<DisciplineItem | null>(null);
  const [assigning, setAssigning] = useState<{
    dogId: string;
    disciplineId: string;
  } | null>(null);

  // A ready-made discipline becomes the handler's on first use, silently.
  const ensureId = async (item: DisciplineItem) => {
    if (item.id) return item.id;
    try {
      const { id } = await copy.mutateAsync({
        key: item.catalogKey!,
        lng: disciplines.lng,
      });
      return id;
    } catch {
      toast.danger(t(($) => $.disciplines.prepareError));
      return null;
    }
  };
  const freeDogs = (item: DisciplineItem) =>
    dogs.filter((dog) => !item.dogs.some((trains) => trains.id === dog.id));
  const assign = async (item: DisciplineItem, dogId: string) => {
    const disciplineId = await ensureId(item);
    if (!disciplineId) return;
    setPicking(null);
    setAssigning({ dogId, disciplineId });
  };

  if (disciplines.isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.disciplines.loading)}
      </p>
    );
  }
  if (!disciplines.groups) {
    return (
      <div
        role="alert"
        className="flex animate-enter flex-col items-start gap-3"
      >
        <p className="text-sm text-danger">
          {t(($) => $.disciplines.loadError)}
        </p>
        <Button variant="secondary" onPress={disciplines.refetch}>
          {t(($) => $.disciplines.retry)}
        </Button>
      </div>
    );
  }

  const groups = disciplines.groups;
  return (
    <>
      <Accordion allowsMultipleExpanded className="flex flex-col gap-2">
        {groups.map((group) => (
          <Accordion.Item key={group.key} id={group.key}>
            <Accordion.Heading level={2}>
              <GroupTrigger group={group} dogs={dogs} />
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body>
                <ul className="grid stagger grid-cols-1 gap-4 pt-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {group.items.map((item) => (
                    <li
                      key={item.id ?? item.catalogKey}
                      className="flex min-w-0 flex-col"
                    >
                      <DisciplineTile
                        item={item}
                        dogs={dogs}
                        freeDogs={freeDogs(item)}
                        isBusy={copy.isPending}
                        onOpen={async () => {
                          const disciplineId = await ensureId(item);
                          if (disciplineId) {
                            void navigate({
                              to: ROUTES.discipline,
                              params: { disciplineId },
                            });
                          }
                        }}
                        onAddToDog={() => {
                          const free = freeDogs(item);
                          if (free.length === 1) void assign(item, free[0]!.id);
                          else setPicking(item);
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
      {picking && (
        <DogPickDialog
          name={picking.name}
          dogs={freeDogs(picking)}
          isPending={copy.isPending}
          onPick={(dogId) => void assign(picking, dogId)}
          onClose={() => setPicking(null)}
        />
      )}
      {assigning && (
        <AssignToDog {...assigning} onClose={() => setAssigning(null)} />
      )}
    </>
  );
}
