/** Keep surviving step IDs when text or order changes; discard blank rows. */
export function exerciseSteps(
  steps: { id: string; text: string }[] | undefined,
) {
  return steps
    ?.map(({ id, text }) => ({ id, text: text.trim() }))
    .filter(({ text }) => text.length > 0);
}
