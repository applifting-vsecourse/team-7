import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

// Public catalog of ready-made disciplines (#14): the landing page shows it
// without a session, the app copies picked disciplines into the library.
const catalogDisciplineSchema = z.object({
  key: z.string(),
  shortName: z.string(),
  name: z.string(),
  description: z.string(),
  goals: z.array(
    z.object({
      name: z.string(),
      exercises: z.array(z.object({ name: z.string() })),
    }),
  ),
});
const catalogCategorySchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  disciplines: z.array(catalogDisciplineSchema),
});
const catalogSchema = z.object({ categories: z.array(catalogCategorySchema) });

export type CatalogDiscipline = z.infer<typeof catalogDisciplineSchema>;
export type CatalogCategory = z.infer<typeof catalogCategorySchema>;
export type CatalogLanguage = "cs" | "en";

export const catalogLanguage = (lng: string): CatalogLanguage =>
  lng.startsWith("en") ? "en" : "cs";

const fetchCategories = async (
  resource: string,
  lng: CatalogLanguage,
  signal: AbortSignal,
) =>
  catalogSchema.parse(
    await api.get(resource, { searchParams: { lng }, signal }).json(),
  ).categories;

// Both lists change only with a deploy, so they never go stale in a session.
export const catalogQueryOptions = (lng: CatalogLanguage) =>
  queryOptions({
    queryKey: ["catalog", lng],
    queryFn: ({ signal }) => fetchCategories("catalog", lng, signal),
    staleTime: Infinity,
  });

export const catalogSamplesQueryOptions = (lng: CatalogLanguage) =>
  queryOptions({
    queryKey: ["catalog", "samples", lng],
    queryFn: ({ signal }) => fetchCategories("catalog/samples", lng, signal),
    staleTime: Infinity,
  });
