// The onslaught (GAME_DESIGN §6): one army against wave after wave, and the question how far it gets. The device remembers
// the best result of each faction.
import type { Amounts, LadderDef } from "../story/types.ts";
import type { BattleState } from "./battle/state.ts";
import { battleOn, ledArmy } from "./ladderBattle.ts";
import { type Army, drawArmy, readArmy } from "./ladderCustom.ts";
import { drawnOrder, ordersOf } from "./ladderOrders.ts";
import { createRng, seedRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";
import { sumOf } from "./world/economy.ts";

export type OnslaughtChoice = {
  readonly own: FactionId;
  readonly army: Army;
  /** By id. Missing = the first of the faction. */
  readonly order?: string;
};
/** `wave`: the last one that has come. `routed`: how many enemies have fallen in all of them. */
export type OnslaughtResult = { readonly wave: number; readonly routed: number; readonly won: boolean };
export type OnslaughtRecords = Readonly<Record<FactionId, OnslaughtResult>>;

/** By chance, but always the same for the same number. */
export function placeIn({ onslaught }: LadderDef, seed: number): string {
  if (!onslaught) throw new Error("There is no onslaught");
  return createRng(seedRng(seed, "place")).pick(onslaught.places);
}

/** The other factions in turn: so every wave asks for something else. */
export function wavesOf(rules: Rules, def: LadderDef, own: FactionId, seed: number) {
  const { onslaught } = def;
  if (!onslaught) throw new Error("There is no onslaught");
  const rng = createRng(seedRng(seed, "waves"));
  const others = rng.shuffled(Object.keys(def.armies).filter((faction) => faction !== own));
  let budget: Amounts = onslaught.first;
  return Array.from({ length: onslaught.waves }, (_, index) => {
    const faction = others[index % others.length] ?? own;
    const army = drawArmy(rules, def, faction, rng, budget);
    budget = sumOf(budget, onslaught.more);
    const units = ledArmy(rules, def, faction, army, (index + 1) % onslaught.boss === 0);
    return { faction, squads: units.map((unit, at) => ({ id: `d${index + 1}.${at + 1}`, unit })) };
  });
}

/** Drawn beforehand: the battle itself has no chance but the luck of a blow. */
function boonsFor(rules: Rules, { onslaught }: LadderDef, waves: number, seed: number): string[][] {
  const { boons: count = 0 } = onslaught ?? {};
  if (count === 0) return [];
  const rng = createRng(seedRng(seed, "boons"));
  const all = (rules.boons ?? []).map(({ id }) => id);
  return Array.from({ length: waves }, () => rng.shuffled(all).slice(0, count));
}

export function onslaughtBattle(
  rules: Rules,
  def: LadderDef,
  { own, army, order }: OnslaughtChoice,
  seed: number,
): GameState {
  const [first, ...others] = wavesOf(rules, def, own, seed);
  if (!first || !def.onslaught) throw new Error("There is no onslaught");
  const { every, rest, waves: all } = def.onslaught;
  const orders = def.orders ? 1 : 0;
  return battleOn(rules, {
    ...{ place: placeIn(def, seed), seed, fought: 0, closing: undefined, orders },
    attacker: {
      ...{ faction: own, order },
      squads: ledArmy(rules, def, own, army, false).map((unit, index) => ({ id: `a${index + 1}`, unit })),
    },
    // All of them come in the colours of the first
    defender: { ...first, order: drawnOrder(rules, first.faction, seed) },
    waves: {
      ...{ all, every, rest, orders, since: 1, coming: others.map(({ squads }) => squads) },
      ...{ boons: boonsFor(rules, def, others.length, seed), offer: [] },
    },
    controllers: { [own]: "human", [first.faction]: "ai" },
    // Always the same, or results could not be compared
    difficulty: "normal",
  });
}

export function onslaughtResult({ waves, squads, winner }: BattleState): OnslaughtResult {
  return {
    wave: (waves?.all ?? 1) - (waves?.coming.length ?? 0),
    routed: squads.filter(({ side, health }) => side === "defender" && health === 0).length,
    won: winner === "attacker",
  };
}

const isBetter = (one: OnslaughtResult, than: OnslaughtResult): boolean =>
  one.won !== than.won ? one.won : one.wave !== than.wave ? one.wave > than.wave : one.routed > than.routed;

export function withResult(
  records: OnslaughtRecords,
  own: FactionId,
  result: OnslaughtResult,
): OnslaughtRecords {
  const before = records[own];
  return before && !isBetter(result, before) ? records : { ...records, [own]: result };
}

/** From settings of the device, which may be old or broken: what does not fit begins anew. */
export function readOnslaught(
  rules: Rules,
  def: LadderDef,
  stored: unknown,
): { readonly choice: OnslaughtChoice; readonly records: OnslaughtRecords } {
  const { own, army, records, order } = (typeof stored === "object" && stored !== null ? stored : {}) as {
    readonly [key: string]: unknown;
  };
  const factions = Object.keys(def.armies);
  const faction = factions.find((one) => one === own) ?? factions[0] ?? "";
  const known = Object.entries((records ?? {}) as Record<string, OnslaughtResult | null>).filter(
    ([id, one]) =>
      factions.includes(id) &&
      Number.isSafeInteger(one?.wave) &&
      Number.isSafeInteger(one?.routed) &&
      typeof one?.won === "boolean",
  );
  const brought = def.orders && ordersOf(rules, faction).find(({ id }) => id === order)?.id;
  return {
    choice: {
      ...{ own: faction, army: readArmy(rules, def, faction, army) ?? def.custom?.squads ?? [] },
      ...(brought !== undefined && { order: brought }),
    },
    records: Object.fromEntries(known) as OnslaughtRecords,
  };
}
