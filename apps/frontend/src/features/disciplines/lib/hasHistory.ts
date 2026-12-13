import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";

/** The API refused a delete because the item has training history (#155). */
export const hasHistory = (error: unknown) =>
  subscriptionError(error) === "hasHistory";
