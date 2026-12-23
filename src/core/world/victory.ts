// How a game ends (GAME_DESIGN §4.7): whoever has no city for too long is out, and the last one left has won.
import type { Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { takeCity } from "./city.ts";
import type { WorldEvent } from "./commands.ts";
import { explore } from "./sight.ts";
import type { WorldState } from "./state.ts";

/** So many days a faction can go on without a city. */
export const EXILE = 5;

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

export const hasCity = (world: WorldState, faction: FactionId): boolean =>
  world.cities.some((city) => city.faction === faction);

/** Neither a city nor anyone on the map who could take one. */
const isHopeless = (world: WorldState, faction: FactionId): boolean =>
  !hasCity(world, faction) && !world.heroes.some((hero) => hero.faction === faction);

/** After every command: whoever has nothing left is out. The faction whose turn it is only once it ends its day. */
export function judge(before: WorldState): Step {
  let step: Step = { world: before, events: [] };
  for (const faction of before.factions) {
    if (faction === before.turn || step.world.winner) continue;
    if (isHopeless(step.world, faction)) step = also(step, fall(step.world, faction));
  }
  return step;
}

/** The end of a day for the faction whose turn it was. */
export const judgeOwn = (world: WorldState): Step =>
  isHopeless(world, world.turn) ? fall(world, world.turn) : { world, events: [] };

/** The morning of a faction: another day without a city, or none any more. Too many of them, and it is out. */
export function countExile(before: WorldState, faction: FactionId): Step {
  const days = hasCity(before, faction) ? 0 : (before.exile[faction] ?? 0) + 1;
  const world = { ...before, exile: { ...before.exile, [faction]: days } };
  return days > EXILE ? fall(world, faction) : { world, events: [] };
}

/** `from` gives up, and whoever's turn it is gets the cities and outposts. The heroes go home. */
export function surrender(rules: Rules, before: WorldState, from: FactionId): Step {
  const { turn: to } = before;
  let world = before;
  for (const city of before.cities) if (city.faction === from) world = takeCity(world, city, to);
  world = {
    ...world,
    outposts: world.outposts.map((one) => (one.owner === from ? { ...one, owner: to } : one)),
  };
  const fallen = fall(world, from);
  return {
    world: explore(rules, fallen.world, to),
    events: [{ type: "surrendered", faction: from, to }, ...fallen.events],
  };
}

function fall(before: WorldState, faction: FactionId): Step {
  // Somebody who plays alone has nobody to lose against
  if (before.factions.length < 2) return { world: before, events: [] };
  const factions = before.factions.filter((one) => one !== faction);
  const [first] = factions;
  const winner = factions.length === 1 && first !== undefined ? first : null;
  const events: WorldEvent[] = [{ type: "factionFell", faction }];
  if (winner) events.push({ type: "gameWon", faction: winner });
  const world: WorldState = {
    ...forgotten(before, faction),
    factions,
    winner,
    heroes: before.heroes.filter((hero) => hero.faction !== faction),
    away: before.away.filter(({ hero }) => hero.faction !== faction),
    outposts: before.outposts.map((one) => (one.owner === faction ? { ...one, owner: null } : one)),
  };
  return { world, events };
}

/** Whoever is out of the game has no treaties any more. */
const forgotten = (world: WorldState, faction: FactionId): WorldState => ({
  ...world,
  treaties: world.treaties.filter(({ between }) => !between.includes(faction)),
  offers: world.offers.filter(({ from, to }) => from !== faction && to !== faction),
  broken: world.broken.filter(({ by, to }) => by !== faction && to !== faction),
  ritual: { ...world.ritual, [faction]: 0 },
  gifts: world.gifts.filter(({ by, to }) => by !== faction && to !== faction),
});

export const also = (first: Step, second: Step): Step => ({
  world: second.world,
  events: [...first.events, ...second.events],
});
