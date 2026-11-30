/** US-014: what may have helped in a training; keys match the API. */
export const HELPED_TAGS = [
  "treat",
  "toy",
  "calm",
  "busy",
  "tired",
  "short",
] as const;
export type HelpedTag = (typeof HELPED_TAGS)[number];

export const isHelpedTag = (value: string): value is HelpedTag =>
  (HELPED_TAGS as readonly string[]).includes(value);
