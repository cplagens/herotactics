// A single battle with the armies and places of a ladder (GAME_DESIGN §6): nothing is won or lost, and everybody has the
// same roles. For trying things out, and for two people on one device.
import type { LadderDef, LadderFreeDef } from "../story/types.ts";
import { battleOn, ledArmy } from "./ladderBattle.ts";
import type { Rules } from "./rules.ts";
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
};

/** Everywhere the ladder leads, each place once. */
export const freePlaces = ({ steps, division }: LadderDef): readonly string[] => [
  ...new Set([...steps, ...(division?.steps ?? [])].map(({ map }) => map)),
];

export function freeBattle(rules: Rules, def: LadderDef, choice: FreeChoice, seed: number): GameState {
  const { own, other, place, size, opponent } = choice;
  const army = def.free?.find(({ id }) => id === size);
  if (!army) throw new Error(`"${def.id}" has no free battle "${size}"`);
  const squads = (faction: FactionId, prefix: string) =>
    unitsOf(rules, def, faction, army).map((unit, index) => ({ id: `${prefix}${index + 1}`, unit }));
  return battleOn(rules, {
    ...{ place, seed, fought: 0, closing: def.closing },
    law: def.laws?.find(({ id }) => id === choice.law),
    attacker: { faction: own, squads: squads(own, "a") },
    defender: { faction: other, squads: squads(other, "d") },
    controllers: { [own]: "human", [other]: opponent === "human" ? "human" : "ai" },
    difficulty: opponent === "human" ? "normal" : opponent,
  });
}

/** Who comes for a faction, its leader last. */
export const unitsOf = (
  rules: Rules,
  def: LadderDef,
  faction: FactionId,
  { squads, boss }: LadderFreeDef,
): readonly string[] => ledArmy(rules, def, faction, squads, boss === true);

/** From a setting of the device, which may be old or broken: what does not fit is replaced by the first one there is. */
export function readFreeChoice(def: LadderDef, stored: unknown): FreeChoice {
  const wish = (typeof stored === "object" && stored !== null ? stored : {}) as Record<string, unknown>;
  const among = <Value extends string>(all: readonly Value[], wished: unknown, usual = all[0]): Value => {
    const found = all.find((one) => one === wished) ?? usual;
    if (found === undefined) throw new Error(`"${def.id}" has nothing to choose from`);
    return found;
  };
  const factions = Object.keys(def.armies);
  const own = among(factions, wish.own);
  const law = def.laws?.find(({ id }) => id === wish.law)?.id;
  return {
    own,
    other: among(
      factions.filter((faction) => faction !== own),
      wish.other,
    ),
    place: among(freePlaces(def), wish.place),
    size: among(
      (def.free ?? []).map(({ id }) => id),
      wish.size,
    ),
    opponent: among<FreeChoice["opponent"]>([...DIFFICULTIES, "human"], wish.opponent, "normal"),
    ...(law !== undefined && { law }),
  };
}
