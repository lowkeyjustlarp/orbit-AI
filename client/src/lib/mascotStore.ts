import { useSyncExternalStore } from "react";
import type { CharacterLook, CustomCharacter, PersonalityId, ThemeId } from "../types";
import type { Season } from "./fun";

// A tiny shared store for how characters look (accessories, colors, your own
// character, pixel mode). App keeps it in sync with Settings, so every <Mascot>
// on the page updates without passing these props everywhere.

export interface MascotLookState {
  theme: ThemeId;
  looks: Partial<Record<PersonalityId, CharacterLook>>;
  custom: CustomCharacter | null;
  pixel: boolean;
  /** Holiday outfits (null = no event, or turned off) */
  season: Season;
  /** Characters at Legend friendship level get a golden glow */
  legends: PersonalityId[];
}

let state: MascotLookState = { theme: "navy", looks: {}, custom: null, pixel: false, season: null, legends: [] };
const listeners = new Set<() => void>();

export function setMascotLook(next: MascotLookState) {
  if (
    next.theme === state.theme &&
    next.looks === state.looks &&
    next.custom === state.custom &&
    next.pixel === state.pixel &&
    next.season === state.season &&
    next.legends.join() === state.legends.join()
  )
    return;
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMascotLook(): MascotLookState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
