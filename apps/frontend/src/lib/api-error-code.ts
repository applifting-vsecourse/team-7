/** The `code` the API attached to an error (see `beforeError` in api-client). */
export function apiErrorCode(error: unknown): string | undefined {
  return error instanceof Error
    ? (error as Error & { subscriptionCode?: string }).subscriptionCode
    : undefined;
}
