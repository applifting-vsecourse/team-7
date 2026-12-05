import { Link as KitLink } from "@heroui/react";
import { useTranslation } from "react-i18next";

export function SharedFooter() {
  const { t } = useTranslation();
  return (
    <footer className="flex flex-col gap-4">
      <hr className="border-border" />
      <p className="flex flex-wrap items-center gap-x-1 text-sm leading-6">
        {t(($) => $.sharing.footerPrefix)}
        <KitLink href="/">TrainLoop</KitLink>
        {t(($) => $.sharing.footerSuffix)}
      </p>
    </footer>
  );
}
