import { z } from "zod";

import { api } from "@/lib/api-client";

import { savedItemSchema } from "./disciplinesQueryOptions";

export async function copyCatalogDiscipline({
  key,
  lng,
}: {
  key: string;
  lng: string;
}) {
  return savedItemSchema
    .extend({ created: z.boolean() })
    .parse(
      await api
        .post(`catalog/${encodeURIComponent(key)}/copy`, { json: { lng } })
        .json(),
    );
}
