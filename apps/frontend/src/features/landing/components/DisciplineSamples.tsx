import { useState } from "react";
import { Button, Tabs } from "@heroui/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { withViewTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

import {
  catalogLanguage,
  catalogSamplesQueryOptions,
} from "@/features/catalog/api/catalogQueryOptions";
import { CatalogDisciplinePreview } from "@/features/catalog/components/CatalogDisciplinePreview";

export function DisciplineSamples() {
  const { t, i18n } = useTranslation();
  const { data, isPending, isError, isPlaceholderData, refetch } = useQuery({
    ...catalogSamplesQueryOptions(
      catalogLanguage(i18n.resolvedLanguage ?? "cs"),
    ),
    placeholderData: keepPreviousData,
  });
  const [picked, setPicked] = useState<string>();

  const samples = data ?? [];
  const selectedIndex = Math.max(
    0,
    samples.findIndex(({ key }) => key === picked),
  );
  const selected = samples[selectedIndex];

  let content;
  if (isPending) {
    content = (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.landing.samples.loading)}
      </p>
    );
  } else if (isError) {
    content = (
      <div
        role="alert"
        className="flex animate-enter flex-col items-start gap-3"
      >
        <p className="text-sm text-danger">
          {t(($) => $.landing.samples.loadError)}
        </p>
        <Button variant="secondary" onPress={() => void refetch()}>
          {t(($) => $.landing.samples.retry)}
        </Button>
      </div>
    );
  } else if (!selected) {
    content = (
      <p className="animate-enter text-sm text-muted">
        {t(($) => $.landing.samples.empty)}
      </p>
    );
  } else {
    content = (
      <Tabs
        className={cn(
          "min-w-0 gap-8 state-dim",
          isPlaceholderData && "opacity-60",
        )}
        aria-busy={isPlaceholderData}
        selectedKey={selected.key}
        onSelectionChange={(key) => {
          const index = samples.findIndex((sample) => sample.key === key);
          void withViewTransition(
            () => setPicked(String(key)),
            [index > selectedIndex ? "forward" : "back"],
          );
        }}
      >
        {/* Tabs hug their names and wrap onto more rows on phones, so every
            category stays reachable without scrolling sideways. */}
        <Tabs.ListContainer className="w-fit max-w-full">
          <Tabs.List
            aria-labelledby="landing-samples"
            className="flex-wrap gap-0.5"
          >
            {samples.map(({ key, name }) => (
              <Tabs.Tab
                key={key}
                id={key}
                className="h-auto min-h-9 w-auto px-3 py-1.5 leading-5"
              >
                {name}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
        {samples.map((sample) => (
          <Tabs.Panel key={sample.key} id={sample.key} className="mt-0 p-0">
            <ul className="grid items-start gap-4 period-transition md:grid-cols-3 md:gap-6">
              {sample.disciplines.map((discipline) => (
                <li key={discipline.key} className="min-w-0">
                  <CatalogDisciplinePreview discipline={discipline} />
                </li>
              ))}
            </ul>
          </Tabs.Panel>
        ))}
      </Tabs>
    );
  }

  return (
    <section
      aria-labelledby="landing-samples"
      className="flex w-full max-w-content flex-col gap-8 px-6 py-16 sm:px-10 md:px-16"
    >
      <div className="flex flex-col gap-3">
        <h2
          id="landing-samples"
          className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl"
        >
          {t(($) => $.landing.samples.heading)}
        </h2>
        {samples.length > 0 ? (
          <p className="text-muted">{t(($) => $.landing.samples.lead)}</p>
        ) : null}
      </div>
      {content}
    </section>
  );
}
