// Rule module: whoever holds enough places of a kind for some days wins the game (GAME_DESIGN §4.7). The count stands in
// the world state, because it depends on every morning since it began.
import type { RitualDef } from "../../story/types.ts";
import { hexKey } from "../hex.ts";
import type { Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "../world/commands.ts";
import { discover } from "../world/sight.ts";
import type { WorldState } from "../world/state.ts";

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

export const ritualOf = (rules: Rules): RitualDef | null =>
  rules.modules.find((one) => one.module === "ritual") ?? null;

/** How many of the places for it a faction holds. */
export const placesHeld = ({ outposts }: RitualDef, world: WorldState, faction: FactionId): number =>
  world.outposts.filter(({ outpost, owner }) => owner === faction && outposts.includes(outpost)).length;

/** Mornings until a faction wins by it, null while its ritual does not run. */
export function ritualLeft(rules: Rules, { ritual }: WorldState, faction: FactionId): number | null {
  const def = ritualOf(rules);
  const count = ritual[faction] ?? 0;
  return def && count > 0 ? def.days + 1 - count : null;
}

/** The morning of a faction. Whoever wins back a place before it has lost nothing. */
export function ritualMorning(rules: Rules, before: WorldState, faction: FactionId): Step {
  const def = ritualOf(rules);
  // Somebody who plays alone has nobody to win against
  if (!def || before.factions.length < 2) return { world: before, events: [] };
  const count = before.ritual[faction] ?? 0;
  if (placesHeld(def, before, faction) < def.hold) {
    if (count === 0) return { world: before, events: [] };
    return { world: counted(before, faction, 0), events: [{ type: "ritualBroken", faction }] };
  }
  const world = shown(def, counted(before, faction, count + 1), faction);
  if (count === 0) return { world, events: [{ type: "ritualBegun", faction, days: def.days }] };
  if (count < def.days) return { world, events: [] };
  return { world: { ...world, winner: faction }, events: [{ type: "gameWon", faction }] };
}

/** It can be seen from afar: everyone learns which places it is about, or nobody could stop it. */
function shown(def: RitualDef, world: WorldState, faction: FactionId): WorldState {
  const places = world.outposts.filter(
    ({ outpost, owner }) => owner === faction && def.outposts.includes(outpost),
  );
  const hexes = new Set(places.map(({ hex }) => hexKey(hex)));
  return world.factions.reduce((now, one) => discover(now, one, hexes), world);
}

const counted = (world: WorldState, faction: FactionId, days: number): WorldState => ({
  ...world,
  ritual: { ...world.ritual, [faction]: days },
});
