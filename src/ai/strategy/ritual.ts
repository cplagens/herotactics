// What the places of a ritual are worth to the AI (rule module "ritual"): more with each one it holds, and most of all
// when they stop somebody who is about to win.
import { placesHeld, ritualLeft, ritualOf } from "../../core/modules/ritual.ts";
import type { Rules } from "../../core/rules.ts";
import type { Outpost, WorldState } from "../../core/world/state.ts";

/** For each place held already, the wanted one included. */
const STEP = 120;
/** To begin the ritual with this one. */
const BEGIN = 500;
/** To stop somebody else, and more for each day that is missing from this many. */
const STOP = 1200;
const LATE = 150;
const DAYS = 8;

export function ritualWorth(rules: Rules, world: WorldState, faction: string, place: Outpost): number {
  const def = ritualOf(rules);
  if (!def?.outposts.includes(place.outpost)) return 0;
  const held = placesHeld(def, world, faction);
  const own = held < def.hold ? STEP * (held + 1) + (held + 1 === def.hold ? BEGIN : 0) : 0;
  const left = place.owner && ritualLeft(rules, world, place.owner);
  return own + (typeof left === "number" ? STOP + LATE * Math.max(0, DAYS - left) : 0);
}
