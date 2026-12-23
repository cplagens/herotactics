// Commands on the world map: checks and effects.
import type { RuleError } from "../commands.ts";
import type { Rng } from "../rng.ts";
import { type Rules, unitDef } from "../rules.ts";
import type { FactionId } from "../state.ts";
import { build, buildRefusal, dismiss, offersOf, plansFor, recruit, recruitRefusal } from "./city.ts";
import type { WorldCommand, WorldEvent } from "./commands.ts";
import { endDay } from "./day.ts";
import { answerOffer, breakTreaty, isBreakable, offerRefusal, offerTreaty, payTribute } from "./diplomacy.ts";
import { choiceRefusal, choicesOf, choose, findOf } from "./finds.ts";
import { candidatesFor, handOver, hireHero, hireRefusal, takersFor } from "./heroes.ts";
import { evolve, evolveRefusal, learn, skillOffers } from "./learning.ts";
import { heroPathsToday, ownHero, walk } from "./move.ts";
import type { Hero, WorldState } from "./state.ts";
import { trade, tradeRefusal } from "./trade.ts";

type WorldResult =
  | { readonly ok: true; readonly world: WorldState; readonly events: readonly WorldEvent[] }
  | { readonly ok: false; readonly reason: RuleError };

const answer = (
  result: { readonly world: WorldState; readonly events: readonly WorldEvent[] } | RuleError,
): WorldResult => (typeof result === "string" ? { ok: false, reason: result } : { ok: true, ...result });

/** `closeBattle` needs the battle: `apply` in core/apply.ts takes care of it. */
export type MapCommand = Exclude<WorldCommand, { readonly type: "closeBattle" }>;

export function applyWorld(
  rules: Rules,
  world: WorldState,
  command: MapCommand,
  rng: Rng,
  share: (faction: FactionId) => number,
): WorldResult {
  switch (command.type) {
    case "moveHero": {
      const hero = ownHero(world, command.hero);
      return answer(hero ? walk(rules, world, hero, command.path) : "noHero");
    }
    case "build":
      return answer(build(rules, world, command.city, command.building));
    case "recruit":
      return answer(recruit(rules, world, command.city, command.unit));
    case "hireHero":
      return answer(hireHero(rules, world, command.city, command.hero));
    case "handOver":
      return answer(handOver(world, command.hero, command.squad, command.to));
    case "dismiss": {
      const hero = ownHero(world, command.hero);
      return answer(hero ? dismiss(world, hero, command.squad) : "noHero");
    }
    case "learn": {
      const hero = ownHero(world, command.hero);
      return answer(hero ? learn(rules, world, hero, command.skill) : "noHero");
    }
    case "evolve": {
      const hero = ownHero(world, command.hero);
      return answer(hero ? evolve(rules, world, hero, command.squad, command.unit) : "noHero");
    }
    case "choose": {
      const hero = ownHero(world, command.hero);
      return answer(hero ? choose(rules, world, hero, command.choice) : "noHero");
    }
    case "offerTreaty":
      return answer(offerTreaty(world, command.to, command.kind));
    case "answerOffer":
      return answer(answerOffer(rules, world, command.from, command.accept));
    case "breakTreaty":
      return answer(breakTreaty(world, command.with));
    case "trade":
      return answer(trade(rules, world, command.resource, command.amount));
    case "payTribute":
      return answer(payTribute(rules, world, command.to, command.amount));
    case "endDay":
      return answer(endDay(rules, world, rng, share));
  }
}

/** Everything the faction whose turn it is can do today, in a fixed order. */
export function legalWorldCommands(rules: Rules, world: WorldState): WorldCommand[] {
  const own = world.heroes.filter(({ faction }) => faction === world.turn);
  const cities = world.cities.filter(({ faction }) => faction === world.turn);
  return [
    ...own.flatMap((hero) =>
      heroPathsToday(rules, world, hero).map(
        ({ hexes }): WorldCommand => ({ type: "moveHero", hero: hero.id, path: hexes }),
      ),
    ),
    ...cities.flatMap((city) => [
      ...plansFor(rules, city)
        .filter(({ id }) => !buildRefusal(rules, world, city, id))
        .map(({ id }): WorldCommand => ({ type: "build", city: city.hex, building: id })),
      ...offersOf(rules, city)
        .filter((unit) => !recruitRefusal(rules, world, city, unit))
        .map((unit): WorldCommand => ({ type: "recruit", city: city.hex, unit })),
      ...candidatesFor(rules, world, city)
        .filter(({ id }) => !hireRefusal(rules, world, city, id))
        .map(({ id }): WorldCommand => ({ type: "hireHero", city: city.hex, hero: id })),
    ]),
    ...own.flatMap((hero) => progressOf(rules, world, hero)),
    ...own.flatMap((hero) =>
      takersFor(world, hero).flatMap((to) =>
        hero.squads.map(
          (squad): WorldCommand => ({ type: "handOver", hero: hero.id, squad: squad.id, to: to.id }),
        ),
      ),
    ),
    ...own.flatMap(({ id, squads }) =>
      squads.map((squad): WorldCommand => ({ type: "dismiss", hero: id, squad: squad.id })),
    ),
    ...rules.resources.flatMap(({ id }) =>
      [1, -1]
        .filter((amount) => !tradeRefusal(rules, world, id, amount))
        .map((amount): WorldCommand => ({ type: "trade", resource: id, amount })),
    ),
    ...diplomacyOf(world),
    { type: "endDay" },
  ];
}

function diplomacyOf(world: WorldState): WorldCommand[] {
  return [
    ...world.offers
      .filter(({ to }) => to === world.turn)
      .flatMap(({ from }): WorldCommand[] => [
        { type: "answerOffer", from, accept: true },
        { type: "answerOffer", from, accept: false },
      ]),
    ...world.factions.flatMap((other): WorldCommand[] => [
      ...(["truce", "peace", "surrender"] as const)
        .filter((kind) => !offerRefusal(world, other, kind))
        .map((kind): WorldCommand => ({ type: "offerTreaty", to: other, kind })),
      ...(isBreakable(world, other) ? [{ type: "breakTreaty", with: other } as const] : []),
    ]),
  ];
}

function progressOf(rules: Rules, world: WorldState, hero: Hero): WorldCommand[] {
  const find = findOf(world, hero);
  return [
    ...(find ? choicesOf(rules, find) : [])
      .filter((choice) => !choiceRefusal(world, hero, choice))
      .map(({ id }): WorldCommand => ({ type: "choose", hero: hero.id, choice: id })),
    ...skillOffers(rules, hero).map(({ id }): WorldCommand => ({ type: "learn", hero: hero.id, skill: id })),
    ...hero.squads.flatMap((squad) =>
      (unitDef(rules, squad.unit).evolves?.to ?? [])
        .filter((unit) => !evolveRefusal(rules, world, hero, squad, unit))
        .map((unit): WorldCommand => ({ type: "evolve", hero: hero.id, squad: squad.id, unit })),
    ),
  ];
}
