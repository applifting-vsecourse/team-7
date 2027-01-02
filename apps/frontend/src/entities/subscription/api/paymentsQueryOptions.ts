import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

const paymentSchema = z.object({
  id: z.number().int().positive(),
  date: z.iso.date(),
  from: z.iso.date(),
  through: z.iso.date(),
  billingPeriod: z.enum(["monthly", "yearly"]),
  amountCzk: z.number().int().positive(),
  paid: z.boolean(),
});

export type Payment = z.infer<typeof paymentSchema>;

export const paymentsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["subscriptionPayments", userId],
    // Scheduled renewals can settle while the page is open.
    refetchInterval: 60_000,
    queryFn: async ({ signal }) =>
      z
        .array(paymentSchema)
        .parse(
          await api.get("users/me/subscription/payments", { signal }).json(),
        ),
  });
