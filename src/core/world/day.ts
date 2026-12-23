// Turns and days (GAME_DESIGN §4.1).

import { hexKey } from "../hex.ts";
import { appearsOn, spawnMorning } from "../modules/neutralSpawns.ts";
import { ritualMorning } from "../modules/ritual.ts";
import { cycleOf, harmed, isChanged, levelOn } from "../modules/terrainCycle.ts";
import type { Rng } from "../rng.ts";
import type { Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { cityMorning, rested } from "./city.ts";
import { guardsRest, heroesReturn } from "./clash.ts";
import type { WorldEvent } from "./commands.ts";
import { offersLapse, treatiesEnd } from "./diplomacy.ts";
import { supply } from "./economy.ts";
import { marchOf } from "./move.ts";
import { scoutReports } from "./scouts.ts";
import { explore } from "./sight.ts";
import { cityOn, fieldAt, type Hero, originalFields, type WorldState } from "./state.ts";
import { also, countExile, judgeOwn } from "./victory.ts";

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** `share`: percent of its income that a faction gets. */
export function endDay(
  rules: Rules,
  world: WorldState,
  rng: Rng,
  share: (faction: FactionId) => number,
): Step {
  const order = world.factions;
  let at = order.indexOf(world.turn);
  const lapsed = offersLapse(world);
  let step: Step = also(lapsed, judgeOwn(lapsed.world));
  while (!step.world.winner) {
    at = (at + 1) % order.length;
    if (at === 0) {
      const morning = { ...step.world, day: step.world.day + 1 };
      step = { ...step, world: spawnMorning(rules, guardsRest(rules, morning), rng) };
    }
    const turn = order[at];
    if (turn === undefined || !step.world.factions.includes(turn)) continue;
    step = also(step, countExile(step.world, turn));
    // Whoever has just gone has no turn any more
    if (step.world.factions.includes(turn) && !step.world.winner) {
      return also(step, startTurn(rules, { ...step.world, turn }, share(turn)));
    }
  }
  return step;
}

/** What happens at the start of the turn of a faction, before it decides anything. */
function startTurn(rules: Rules, before: WorldState, share: number): Step {
  const { turn: faction, day } = before;
  const began: WorldEvent = { type: "dayStarted", faction, day };
  // On the first day everyone has what the world gives them, whoever begins
  if (day === 1) return { world: before, events: [began] };
  // First the buildings, so that a new one counts from its first morning
  const built = cityMorning(before);
  const supplied = supply(rules, built.world, faction, share);
  const back = heroesReturn(rules, supplied.world);
  const hurt: WorldEvent[] = [];
  const heroes = back.world.heroes.map((hero) => {
    if (hero.faction !== faction) return hero;
    const { id, unit } = hero;
    const woken = onChangedGround(rules, back.world, hero);
    if (woken !== hero) hurt.push({ type: "groundHurt", faction, hero: id, unit });
    return { ...rested(rules, back.world, woken), moves: marchOf(rules, back.world, hero) };
  });
  const peace = treatiesEnd({ ...back.world, heroes });
  const ritual = ritualMorning(rules, peace.world, faction);
  const world = explore(rules, ritual.world, faction);
  const ground = groundNews(rules, day, faction);
  return {
    world,
    events: [
      ...[began, ...peace.events, ...ground, ...built.events, ...supplied.events, ...back.events, ...hurt],
      ...ritual.events,
      ...scoutReports(rules, world, faction),
    ],
  };
}

function groundNews(rules: Rules, day: number, faction: FactionId): WorldEvent[] {
  const def = cycleOf(rules);
  const [before, now] = def ? [levelOn(def, day - 1), levelOn(def, day)] : [null, null];
  if ((before === null) === (now === null)) return [];
  const changed: WorldEvent = { type: "groundChanged", faction, begins: now !== null };
  return appearsOn(rules, day) ? [changed, { type: "findsAppeared", faction }] : [changed];
}

/** The same hero if it does them no harm. Cities protect whoever they belong to. */
function onChangedGround(rules: Rules, world: WorldState, hero: Hero): Hero {
  const def = cycleOf(rules);
  const original = originalFields(rules, world).get(hexKey(hero.hex));
  const terrain = fieldAt(rules, world, hero.hex)?.terrain;
  if (!def || !original || !terrain || !isChanged(def, original, world.day)) return hero;
  if (cityOn(world, hero.hex)?.faction === hero.faction) return hero;
  const after = harmed(rules, def, hero, terrain);
  const squads = hero.squads.map((squad) => harmed(rules, def, squad, terrain));
  const same = after === hero && squads.every((squad, index) => squad === hero.squads[index]);
  return same ? hero : { ...after, squads };
}
