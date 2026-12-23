// The AI on the world map (ARCHITECTURE §6). Asked again after every command, so it always answers to what it sees now
// and keeps no plans. It gets a view and knows no more than a person in its place.
import { type Hex, hexKey, sameHex } from "../../core/hex.ts";
import { createRng, type Rng } from "../../core/rng.ts";
import { findDef, type Rules } from "../../core/rules.ts";
import type { PlayerView } from "../../core/visibility.ts";
import { legalWorldCommands } from "../../core/world/apply.ts";
import { guestOf } from "../../core/world/city.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { findOf } from "../../core/world/finds.ts";
import { armyOf, mightOf } from "../../core/world/might.ts";
import { heroPath, heroPathsToday, isHostile } from "../../core/world/move.ts";
import { cityOn, findHero, type Hero, type WorldState } from "../../core/world/state.ts";
import { bestBuilding, bestRecruit, squadToReplace } from "./cities.ts";
import { hurtsTomorrow } from "./danger.ts";
import { negotiate } from "./diplomacy.ts";
import { goalsFor, woundsOf } from "./goals.ts";
import { bestHire } from "./heroes.ts";
import { shop } from "./shop.ts";
import { STRATEGIES, type Strategy } from "./skill.ts";
import { choiceWorth } from "./worth.ts";

/** `reason` is for whoever looks for mistakes: `npm run world -- --log`. */
export type WorldPlan = { readonly command: WorldCommand; readonly reason: string };

/** With fewer squads, hiring comes before building. */
const ARMY = 4;
const NEXT_BEST = 4;

/** `standIn`: it only ends the turn of a person, so it begins no battle, sends nobody away and leaves treaties alone. */
export const playWorld = (rules: Rules, view: PlayerView, standIn = false): WorldCommand =>
  planWorld(rules, view, standIn).command;

export function planWorld(rules: Rules, view: PlayerView, standIn = false): WorldPlan {
  const { world, battle, difficulty, random } = view;
  if (battle) return { command: { type: "closeBattle" }, reason: "the battle is over" };
  if (!world) throw new Error("The AI was asked without a world");
  const strategy = STRATEGIES[difficulty.world];
  const legal = legalWorldCommands(rules, world);
  const own = world.heroes.filter(({ faction }) => faction === world.turn);
  return (
    (standIn ? null : negotiate(rules, world)) ??
    grow(rules, world, legal) ??
    spend(rules, world, legal, standIn) ??
    (standIn ? null : purchase(rules, world)) ??
    travelAll(rules, world, own, strategy, createRng(random), standIn) ?? {
      command: { type: "endDay" },
      reason: "nothing left to do",
    }
  );
}

/** What costs no time: skills, finds, better squads. */
function grow(rules: Rules, world: WorldState, legal: readonly WorldCommand[]): WorldPlan | null {
  let best: WorldPlan | null = null;
  let highest = Number.NEGATIVE_INFINITY;
  for (const command of legal) {
    if (command.type === "learn") return { command, reason: "learn" };
    if (command.type === "evolve") return { command, reason: "a better squad" };
    if (command.type !== "choose") continue;
    const hero = findHero(world, command.hero);
    const find = hero && findOf(world, hero);
    const choice = find && findDef(rules, find.find).choices.find(({ id }) => id === command.choice);
    if (!hero || !choice) continue;
    const worth = choiceWorth(rules, choice, woundsOf(rules, hero));
    if (worth > highest) [best, highest] = [{ command, reason: "the best choice" }, worth];
  }
  return best;
}

function spend(
  rules: Rules,
  world: WorldState,
  legal: readonly WorldCommand[],
  standIn: boolean,
): WorldPlan | null {
  const building = bestBuilding(
    rules,
    world,
    legal.filter((command) => command.type === "build"),
  );
  const recruits = legal.filter((command) => command.type === "recruit");
  const [first] = recruits;
  const city = first && cityOn(world, first.city);
  const hero = city && guestOf(world, city);
  const recruit =
    hero &&
    bestRecruit(
      rules,
      world,
      hero,
      recruits.filter((one) => sameHex(one.city, city.hex)),
    );
  if (recruit && (hero.squads.length < ARMY || !building)) return { command: recruit, reason: "hire" };
  if (building) return { command: building, reason: "build" };
  if (standIn) return null;
  const hire = bestHire(
    rules,
    world,
    legal.filter((command) => command.type === "hireHero"),
  );
  if (hire) return { command: hire, reason: "another hero" };
  for (const home of world.cities.filter(({ faction }) => faction === world.turn)) {
    const guest = guestOf(world, home);
    const squad = guest && squadToReplace(rules, world, home, guest);
    if (squad)
      return { command: { type: "dismiss", hero: guest.id, squad }, reason: "room for a better one" };
  }
  return null;
}

function purchase(rules: Rules, world: WorldState): WorldPlan | null {
  const command = shop(rules, world);
  return command && { command, reason: "buy what is missing" };
}

/** The strongest hero chooses first, and nobody else goes where somebody of their own goes already. */
function travelAll(
  rules: Rules,
  world: WorldState,
  own: readonly Hero[],
  strategy: Strategy,
  rng: Rng,
  standIn: boolean,
): WorldPlan | null {
  const taken = new Set<string>();
  const might = new Map(own.map((hero) => [hero.id, mightOf(rules, armyOf(hero))]));
  for (const hero of [...own].sort((a, b) => (might.get(b.id) ?? 0) - (might.get(a.id) ?? 0))) {
    const { plan, goal } = travel(rules, world, hero, strategy, rng, standIn, taken);
    if (plan) return plan;
    if (goal) taken.add(hexKey(goal));
  }
  return null;
}

/** Towards the best goal, as far as today allows. No plan: the hero stays where they are. */
function travel(
  rules: Rules,
  world: WorldState,
  hero: Hero,
  strategy: Strategy,
  rng: Rng,
  standIn: boolean,
  taken: ReadonlySet<string>,
): { readonly plan: WorldPlan | null; readonly goal: Hex | null } {
  const today = new Set(
    heroPathsToday(rules, world, hero).map(({ hexes }) => hexKey(hexes.at(-1) ?? hero.hex)),
  );
  const goals = goalsFor(rules, world, hero, strategy).filter(({ hex }) => !taken.has(hexKey(hex)));
  // A mistake is a goal that is only good, as people pick one, and nothing foolish
  if (rng.int(100) < strategy.mistakes) goals.unshift(...goals.splice(rng.int(NEXT_BEST), 1));
  for (const { hex, reason } of goals) {
    if (sameHex(hex, hero.hex)) return { plan: null, goal: hex };
    if (standIn && isHostile(world, hex, hero.faction)) continue;
    const path = heroPath(rules, world, hero, hex)?.hexes ?? [];
    const steps = path.filter((step, index) => index === 0 || today.has(hexKey(step)));
    // Not to where the ground will hurt them, unless something waits there that is worth it today
    while (steps.length > 1 && steps.length < path.length) {
      const last = steps.at(-1);
      if (last && !hurtsTomorrow(rules, world, hero, last)) break;
      steps.pop();
    }
    if (steps.length > 1)
      return { plan: { command: { type: "moveHero", hero: hero.id, path: steps }, reason }, goal: hex };
    // Too tired for today, but on the way: the others look for something else
    if (path.length > 1) return { plan: null, goal: hex };
  }
  return { plan: null, goal: null };
}
