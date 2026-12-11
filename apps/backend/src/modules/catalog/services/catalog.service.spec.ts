import { describe, expect, it } from "vitest";
import type { PrismaService } from "@/core/prisma/prisma.service";
import { CATALOG_SAMPLES } from "@/shared/domain/discipline-catalog/samples";
import { CatalogService } from "./catalog.service";

// Selection rules and key checks are covered in the domain spec.
describe("CatalogService", () => {
  const service = new CatalogService({} as PrismaService);

  it("returns the whole catalog in the requested language", () => {
    const { categories } = service.getCatalog("en");

    expect(categories).toHaveLength(5);
    expect(categories[0]!.disciplines[0]!.name).toBe("Obedience basics");
  });

  it("returns only the landing samples", () => {
    const { categories } = service.getSamples("cs");

    expect(categories.flatMap((c) => c.disciplines.map((d) => d.key))).toEqual(
      CATALOG_SAMPLES.flatMap((s) => s.disciplines),
    );
  });
});
