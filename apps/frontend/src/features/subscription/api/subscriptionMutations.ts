import { subscriptionSchema } from "@/entities/subscription/api/subscriptionQueryOptions";
import { api } from "@/lib/api-client";

export async function reconcileSubscriptionGoals() {
  return subscriptionSchema.parse(
    await api.post("users/me/subscription/reconcile-goals").json(),
  );
}
