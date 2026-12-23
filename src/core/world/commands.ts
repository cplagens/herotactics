// What can be asked and answered on the world map (GAME_DESIGN §4).
import type { Amounts } from "../../story/types.ts";
import type { Hex } from "../hex.ts";
import type { FactionId } from "../state.ts";
import type { HeroId } from "./state.ts";

export type WorldCommand =
  /**
   * `path` contains start and goal and may be longer than a day: the hero goes as far as the moves last, and stops
   * when someone comes into sight.
   */
  | { readonly type: "moveHero"; readonly hero: HeroId; readonly path: readonly Hex[] }
  /** The turn of the faction is over. After the last one a new day begins. */
  | { readonly type: "endDay" };

/** `faction`: whose doing it is. Others hear of it only as far as `viewFor` and `eventsFor` allow. */
export type WorldEvent = { readonly faction: FactionId } & (
  | {
      readonly type: "heroMoved";
      readonly hero: HeroId;
      /** The hexes really walked, with start and end. */
      readonly path: readonly Hex[];
      /** What is left for today. */
      readonly moves: number;
      /** Whether the player has learned something by it: new ground, or someone who was not in sight. */
      readonly revealed: boolean;
    }
  /** Comes after the walk that ended or led there. */
  | { readonly type: "outpostTaken"; readonly outpost: string; readonly hex: Hex }
  | { readonly type: "dayStarted"; readonly day: number }
  /** What the day has brought, minus upkeep. */
  | { readonly type: "supplied"; readonly balance: Amounts }
  /** The purse was empty: the squads that need this have lost health. */
  | { readonly type: "supplyMissing"; readonly resource: string }
);
