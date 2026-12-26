// A single battle with the armies and places of a ladder (GAME_DESIGN §6): nothing is won or lost, and everybody has the
// same roles. For trying things out, and for two people on one device.
import type { LadderDef, LadderFreeDef, LadderLawDef } from "../story/types.ts";
import { battleOn, ledArmy } from "./ladderBattle.ts";
import { type Army, drawArmy, readArmy, sameRoles } from "./ladderCustom.ts";
import { drawnOrder, ordersOf } from "./ladderOrders.ts";
import { createRng, seedRng } from "./rng.ts";
import { obstacleDef, type Rules } from "./rules.ts";
import { DIFFICULTIES, type Difficulty, type FactionId, type GameState } from "./state.ts";

export type FreeChoice = {
  readonly own: FactionId;
  /** Never the same as `own`: a battle tells its sides apart by their faction. */
  readonly other: FactionId;
  /** A map or a board. */
  readonly place: string;
  readonly size: string;
  /** The AI at one of its levels, or a second person. */
  readonly opponent: Difficulty | "human";
  /** Missing = none. */
  readonly law?: string;
  /** For the size `custom` of the ladder. */
  readonly army?: Army;
  /** The enemies do not come with the same roles, but with an army that is drawn for the same budget. */
  readonly drawn?: true;
  /** Of the own side, by id. Missing = the first of the faction. */
  readonly order?: string;
};

/** Everywhere the ladder leads, each place once. */
export const freePlaces = ({ steps, division }: LadderDef): readonly string[] => [
  ...new Set([...steps, ...(division?.steps ?? [])].flatMap(({ map, others = [] }) => [map, ...others])),
];

/** Without those that only bring something to win: nothing can be won here, and nobody would know what it is good for. */
export const freeLaws = (rules: Rules, { laws = [] }: LadderDef): readonly LadderLawDef[] =>
  laws.filter(
    ({ id: _, features = [], ...others }) =>
      Object.keys(others).length > 0 ||
      !features.every(({ obstacle }) => obstacle && obstacleDef(rules, obstacle).loot),
  );

export function freeBattle(rules: Rules, def: LadderDef, choice: FreeChoice, seed: number): GameState {
  const { own, other, place, size, opponent } = choice;
  const army = sizeOf(def, choice);
  if (!army) throw new Error(`"${def.id}" has no free battle "${size}"`);
  const surprise = def.custom?.id === size && choice.drawn;
  const enemies = surprise
    ? { ...army, squads: drawArmy(rules, def, other, createRng(seedRng(seed, "army"))) }
    : { ...army, squads: sameRoles(rules, def, other, army.squads) };
  const squads = (faction: FactionId, prefix: string, those: LadderFreeDef) =>
    unitsOf(rules, def, faction, those).map((unit, index) => ({ id: `${prefix}${index + 1}`, unit }));
  return battleOn(rules, {
    ...{ place, seed, fought: 0, closing: def.closing },
    laws: freeLaws(rules, def).filter(({ id }) => id === choice.law),
    orders: def.orders ? 1 : 0,
    attacker: { faction: own, squads: squads(own, "a", army), order: choice.order },
    defender: {
      ...{ faction: other, squads: squads(other, "d", enemies) },
      // A second person knows the first one
      order: opponent === "human" ? undefined : drawnOrder(rules, other, seed),
    },
    controllers: { [own]: "human", [other]: opponent === "human" ? "human" : "ai" },
    difficulty: opponent === "human" ? "normal" : opponent,
  });
}

/** Who comes, as chosen. */
export function sizeOf(
  def: LadderDef,
  { size, army }: Pick<FreeChoice, "size" | "army">,
): LadderFreeDef | undefined {
  if (size === def.custom?.id) return { id: size, squads: army ?? def.custom.squads };
  return def.free?.find(({ id }) => id === size);
}

/** Who comes for a faction, its leader last. */
export const unitsOf = (
  rules: Rules,
  def: LadderDef,
  faction: FactionId,
  { squads, boss }: LadderFreeDef,
): readonly string[] => ledArmy(rules, def, faction, squads, boss === true);

/** From a setting of the device, which may be old or broken: what does not fit is replaced by the first one there is. */
export function readFreeChoice(rules: Rules, def: LadderDef, stored: unknown): FreeChoice {
  const wish = (typeof stored === "object" && stored !== null ? stored : {}) as Record<string, unknown>;
  const among = <Value extends string>(all: readonly Value[], wished: unknown, usual = all[0]): Value => {
    const found = all.find((one) => one === wished) ?? usual;
    if (found === undefined) throw new Error(`"${def.id}" has nothing to choose from`);
    return found;
  };
  const factions = Object.keys(def.armies);
  const own = among(factions, wish.own);
  const law = freeLaws(rules, def).find(({ id }) => id === wish.law)?.id;
  const order = def.orders && ordersOf(rules, own).find(({ id }) => id === wish.order)?.id;
  return {
    own,
    other: among(
      factions.filter((faction) => faction !== own),
      wish.other,
    ),
    place: among(freePlaces(def), wish.place),
    size: among(
      [...(def.free ?? []), ...(def.custom ? [def.custom] : [])].map(({ id }) => id),
      wish.size,
    ),
    opponent: among<FreeChoice["opponent"]>([...DIFFICULTIES, "human"], wish.opponent, "normal"),
    ...(law !== undefined && { law }),
    ...(order !== undefined && { order }),
    ...(def.custom && { army: readArmy(rules, def, own, wish.army) ?? def.custom.squads }),
    ...(def.custom && wish.drawn === true && { drawn: true as const }),
  };
}
