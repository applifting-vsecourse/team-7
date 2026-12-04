import { ChevronDown, Globe } from "@gravity-ui/icons";
import { Button, Dropdown, Label } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

const languages = ["cs", "en"] as const;

/** Figma "Language": switches the UI language and keeps it in `lng`. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const current = i18n.resolvedLanguage === "en" ? "en" : "cs";
  return (
    <Dropdown>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${t(($) => $.sharing.language)}: ${t(($) => $.languages[current])}`}
      >
        <Globe className="size-4" aria-hidden="true" />
        {t(($) => $.languages[current])}
        <ChevronDown className="size-4" aria-hidden="true" />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          aria-label={t(($) => $.sharing.language)}
          selectionMode="single"
          selectedKeys={[current]}
          onAction={(key) => {
            const lng = String(key);
            void i18n.changeLanguage(lng);
            void navigate({
              to: ".",
              search: (previous) => ({ ...previous, lng }),
              replace: true,
            });
          }}
        >
          {languages.map((lng) => (
            <Dropdown.Item
              key={lng}
              id={lng}
              textValue={t(($) => $.languages[lng])}
            >
              <Label>{t(($) => $.languages[lng])}</Label>
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
