import type { CatalogLanguage } from "./types";
import { localizeCatalog, type LocalizedCatalog } from "./index";

export const MAX_SAMPLES_PER_CATEGORY = 3;

type CatalogSample = {
  category: string;
  disciplines: readonly string[];
};

/**
 * Disciplines the public landing page shows, per category, in display order.
 * Keys refer to DISCIPLINE_CATALOG; the spec fails when one goes missing.
 */
export const CATALOG_SAMPLES: readonly CatalogSample[] = [
  { category: "everyday", disciplines: ["obedience", "recall", "puppy"] },
  {
    category: "obedience-sports",
    disciplines: ["competitive-obedience", "rally-obedience", "dogdancing"],
  },
  { category: "scent", disciplines: ["nosework", "tracking", "mantrailing"] },
  {
    category: "agility-sports",
    disciplines: ["agility", "hoopers", "disc-dog"],
  },
  {
    category: "mushing",
    disciplines: ["canicross", "bikejoring", "dogtrekking"],
  },
];

/** The landing samples in one language, shaped like the public catalog. */
export function localizeCatalogSamples(
  lng: CatalogLanguage,
  samples: readonly CatalogSample[] = CATALOG_SAMPLES,
): LocalizedCatalog {
  const { categories } = localizeCatalog(lng);
  return {
    categories: samples.map((sample) => {
      const category = categories.find(({ key }) => key === sample.category);
      if (!category) {
        throw new Error(`Unknown sample category "${sample.category}"`);
      }
      return {
        ...category,
        disciplines: sample.disciplines.map((key) => {
          const discipline = category.disciplines.find(
            (item) => item.key === key,
          );
          if (!discipline) {
            throw new Error(
              `Unknown sample discipline "${key}" in "${sample.category}"`,
            );
          }
          return discipline;
        }),
      };
    }),
  };
}
