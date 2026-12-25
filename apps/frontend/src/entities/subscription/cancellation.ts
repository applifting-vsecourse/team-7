/**
 * Reasons offered when cancelling Plus (#196, Figma S11a), in display order.
 * Mirrors the backend's `domain/subscription.ts`; picking one is optional.
 */
export const cancellationReasons = [
  "too_expensive",
  "free_is_enough",
  "training_less",
  "missing_feature",
  "not_working",
  "other",
] as const;
export type CancellationReason = (typeof cancellationReasons)[number];

/** Translation key of each reason; the API values stay snake_case. */
export const reasonLabelKeys = {
  too_expensive: "tooExpensive",
  free_is_enough: "freeIsEnough",
  training_less: "trainingLess",
  missing_feature: "missingFeature",
  not_working: "notWorking",
  other: "other",
} as const satisfies Record<CancellationReason, string>;

/** Reasons that reveal a free-text field (Figma S11b, S11c). */
export const reasonsWithDetail: readonly CancellationReason[] = [
  "missing_feature",
  "other",
];
export const CANCELLATION_DETAIL_MAX = 300;

export type Cancellation = {
  reason: CancellationReason | null;
  detail: string;
};
export const noReason: Cancellation = { reason: null, detail: "" };

/** The request fields for a cancellation; a detail goes only with its reason. */
export function cancellationPayload({ reason, detail }: Cancellation) {
  const text = detail.trim();
  return {
    ...(reason ? { cancelReason: reason } : {}),
    ...(reason && reasonsWithDetail.includes(reason) && text
      ? { cancelDetail: text }
      : {}),
  };
}
