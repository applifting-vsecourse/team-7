import { atom } from "jotai";

// A visit spans route changes within one page load.
const openedTokensAtom = atom(new Set<string>());

export const markShareOpenedAtom = atom(null, (get, set, token: string) => {
  const opened = get(openedTokensAtom);
  if (opened.has(token)) return false;
  set(openedTokensAtom, new Set(opened).add(token));
  return true;
});
