import { describe, expect, it } from "vitest";
import { findCatalogDiscipline } from "./index";
import {
  CATALOG_SAMPLES,
  MAX_SAMPLES_PER_CATEGORY,
  localizeCatalogSamples,
} from "./samples";

describe("CATALOG_SAMPLES", () => {
  it.each(
    CATALOG_SAMPLES.flatMap(({ category, disciplines }) =>
      disciplines.map((key) => [key, category] as const),
    ),
  )("%s exists in catalog category %s", (key, category) => {
    expect(findCatalogDiscipline(key)?.category.key).toBe(category);
  });

  it("keeps at most three disciplines per category", () => {
    for (const { disciplines } of CATALOG_SAMPLES) {
      expect(disciplines.length).toBeGreaterThan(0);
      expect(disciplines.length).toBeLessThanOrEqual(MAX_SAMPLES_PER_CATEGORY);
    }
  });

  it("lists every category and discipline once", () => {
    const categories = CATALOG_SAMPLES.map(({ category }) => category);
    const disciplines = CATALOG_SAMPLES.flatMap((s) => s.disciplines);
    expect(new Set(categories).size).toBe(categories.length);
    expect(new Set(disciplines).size).toBe(disciplines.length);
  });
});

describe("localizeCatalogSamples", () => {
  it("returns the samples in display order and the requested language", () => {
    const { categories } = localizeCatalogSamples("en");

    expect(categories.map(({ key }) => key)).toEqual(
      CATALOG_SAMPLES.map(({ category }) => category),
    );
    expect(categories[0]!.disciplines.map(({ key }) => key)).toEqual([
      "obedience",
      "recall",
      "puppy",
    ]);
    expect(categories[0]!.disciplines[0]!.name).toBe("Obedience basics");
  });

  it("keeps the order given by the samples, not the catalog", () => {
    const { categories } = localizeCatalogSamples("cs", [
      { category: "scent", disciplines: ["mantrailing", "nosework"] },
      { category: "everyday", disciplines: ["tricks"] },
    ]);

    expect(
      categories.map(({ key, disciplines }) => [
        key,
        disciplines.map((d) => d.key),
      ]),
    ).toEqual([
      ["scent", ["mantrailing", "nosework"]],
      ["everyday", ["tricks"]],
    ]);
  });

  it("fails loudly on a key the catalog no longer has", () => {
    expect(() =>
      localizeCatalogSamples("cs", [
        { category: "scent", disciplines: ["renamed"] },
      ]),
    ).toThrow('Unknown sample discipline "renamed" in "scent"');
    expect(() =>
      localizeCatalogSamples("cs", [{ category: "gone", disciplines: [] }]),
    ).toThrow('Unknown sample category "gone"');
  });
});
