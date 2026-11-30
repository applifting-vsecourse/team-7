import { Label, Tag, TagGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { HELPED_TAGS } from "../lib/helpedTags";

/** US-014: optional "what helped today" picked from fixed tags. */
export function HelpedTags({
  value,
  onChange,
  isDisabled,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  isDisabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <TagGroup
      selectionMode="multiple"
      selectedKeys={value}
      disabledKeys={isDisabled ? HELPED_TAGS : []}
      onSelectionChange={(keys) =>
        onChange(
          keys === "all"
            ? [...HELPED_TAGS]
            : HELPED_TAGS.filter((tag) => keys.has(tag)),
        )
      }
    >
      <Label>{t(($) => $.training.helped.question)}</Label>
      <TagGroup.List className="flex-wrap">
        {HELPED_TAGS.map((tag) => (
          <Tag key={tag} id={tag}>
            {t(($) => $.training.helped.tags[tag])}
          </Tag>
        ))}
      </TagGroup.List>
    </TagGroup>
  );
}
