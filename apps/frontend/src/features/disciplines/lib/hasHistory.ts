import { apiErrorCode } from "@/lib/api-error-code";

/** The API refused a delete because the item has training history (#155). */
export const hasHistory = (error: unknown) =>
  apiErrorCode(error) === "hasHistory";
