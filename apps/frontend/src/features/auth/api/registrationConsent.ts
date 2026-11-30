import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

const pendingConsentSchema = z
  .object({ email: z.string().email(), provider: z.literal("google") })
  .nullable();
export const pendingConsentOptions = () =>
  queryOptions({
    queryKey: ["auth", "pendingConsent"],
    queryFn: async () =>
      pendingConsentSchema.parse(await api.get("auth/pending-consent").json()),
    staleTime: 0,
    gcTime: 0,
  });

export const cancelRegistration = () => api.post("auth/cancel-consent");
export async function completeRegistration(consent: boolean) {
  return z
    .object({ callbackURL: z.string() })
    .parse(
      await api.post("auth/complete-consent", { json: { consent } }).json(),
    );
}
