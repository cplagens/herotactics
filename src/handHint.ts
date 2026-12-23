// How figures are moved is said until the player has done it a few times; after that the room belongs to the map.
import { readSetting, writeSetting } from "./platform/settings.ts";

const ENOUGH = 3;
const times = () => Number(readSetting("moved") ?? "0");

export const knowsHow = (): boolean => times() >= ENOUGH;

/** Call when a figure was sent off by hand on the map or the battlefield. */
export function movedByHand(): void {
  if (!knowsHow()) writeSetting("moved", String(times() + 1));
}
