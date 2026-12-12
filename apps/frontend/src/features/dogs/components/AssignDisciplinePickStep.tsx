import { Accordion } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { QueryFeedback } from "@/components/QueryFeedback";

import type { useAssignDisciplineDialog } from "@/features/dogs/hooks/useAssignDisciplineDialog";

import { DisciplineOptions } from "./DisciplineOptions";

type Props = Pick<
  ReturnType<typeof useAssignDisciplineDialog>,
  | "disciplines"
  | "isReady"
  | "expanded"
  | "groups"
  | "disciplineId"
  | "chooseDiscipline"
  | "isCopyError"
> & { withCustom: boolean };

export function AssignDisciplinePickStep({
  disciplines,
  isReady,
  expanded,
  groups,
  disciplineId,
  chooseDiscipline,
  isCopyError,
  withCustom,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <QueryFeedback query={disciplines} />
      {isReady && (
        // Collapsed except what the handler can assign right away,
        // so the dialog stays calm.
        <Accordion allowsMultipleExpanded defaultExpandedKeys={expanded}>
          {groups.map((group) => (
            <Accordion.Item key={group.key} id={group.key}>
              <Accordion.Heading level={3}>
                <Accordion.Trigger>
                  <span className="text-base leading-6 font-semibold tracking-tight">
                    {group.name}
                  </span>
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body>
                  <DisciplineOptions
                    items={group.options}
                    label={group.name}
                    disciplineId={disciplineId}
                    onChange={chooseDiscipline}
                  />
                </Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      )}
      {isReady && withCustom && (
        <DisciplineOptions
          items={[]}
          label={t(($) => $.navigation.disciplines)}
          disciplineId={disciplineId}
          onChange={chooseDiscipline}
          withCustom
        />
      )}
      {isCopyError && (
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.disciplines.prepareError)}
        </p>
      )}
    </>
  );
}
