// A battle as the story describes it, ready to be played.
import type { BattleDef, BattleSideDef } from "../../story/types.ts";
import { fromOffset } from "../hex.ts";
import { readMap } from "../map.ts";
import type { Rules } from "../rules.ts";
import type { Controller, FactionId, GameState } from "../state.ts";
import { startBattle } from "./state.ts";

/** Attackers get the ids a1, a2, …, defenders d1, d2, … Throws if the story does not fit together. */
export function battleGame(
  rules: Rules,
  def: BattleDef,
  controllers: Readonly<Record<FactionId, Controller>>,
): GameState {
  const map = rules.maps.find(({ id }) => id === def.map);
  if (!map) throw new Error(`Unknown map "${def.map}"`);
  const side = ({ faction, squads }: BattleSideDef, prefix: string) => {
    if (!rules.factions.some(({ id }) => id === faction)) throw new Error(`Unknown faction "${faction}"`);
    return {
      faction,
      squads: squads.map(({ unit, column, row }, index) => ({
        id: `${prefix}${index + 1}`,
        unit,
        hex: fromOffset(column, row),
      })),
    };
  };
  const battle = startBattle(rules, {
    board: readMap(map),
    sides: { attacker: side(def.attacker, "a"), defender: side(def.defender, "d") },
  });
  return { story: rules.id, controllers, battle };
}
