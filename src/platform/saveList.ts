// What stands in the list of saves, and which automatic ones have to go. Without storage, so that it can be tested.
import type { FactionId } from "../core/state.ts";

/** `running`, `day` and `battle` are written by themselves, `manual` ones stay until the player deletes them. */
export type SaveKind = "running" | "day" | "battle" | "manual";

export type SaveInfo = {
  readonly id: string;
  /** All saves of a game have the same, also when the player goes back to an earlier one. */
  readonly game: string;
  readonly kind: SaveKind;
  readonly story: string;
  readonly world: string;
  readonly faction: FactionId;
  readonly day: number;
  /** Milliseconds, as in `Date.now()`. */
  readonly time: number;
};

/** How many of each kind a game keeps, the newest ones. */
const KEPT: Readonly<Record<SaveKind, number>> = { running: 1, day: 10, battle: 3, manual: Infinity };
/** How many games of a story keep their automatic saves. */
export const GAMES = 5;

/** Ids of the saves of one story that are too many. */
export function surplus(infos: readonly SaveInfo[]): string[] {
  const newest = [...infos].sort((a, b) => b.time - a.time);
  const automatic = newest.filter(({ kind }) => kind !== "manual");
  const games = new Set([...new Set(automatic.map(({ game }) => game))].slice(0, GAMES));
  const seen = new Map<string, number>();
  return automatic
    .filter(({ game, kind }) => {
      const key = `${game} ${kind}`;
      const count = (seen.get(key) ?? 0) + 1;
      seen.set(key, count);
      return !games.has(game) || count > KEPT[kind];
    })
    .map(({ id }) => id);
}
