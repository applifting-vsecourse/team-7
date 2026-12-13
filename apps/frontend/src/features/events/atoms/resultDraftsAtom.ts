import { atom } from "jotai";

import type { EventResultValues } from "@/features/events/schemas/eventResultSchema";

/** Unsaved rating and note per scheduled exercise, kept when its dialog closes. */
export const resultDraftsAtom = atom<Record<string, EventResultValues>>({});
