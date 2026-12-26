// A free battle passed on to a friend (GAME_DESIGN §6): everything that makes it the same one, and the result to beat, as a
// text that fits into an address. No server knows of it.
import type { LadderDef } from "../story/types.ts";
import { type DailyResult, readResult } from "./ladderDaily.ts";
import { type FreeChoice, freeBattle, readFreeChoice } from "./ladderFree.ts";
import { type Rules, unitDef } from "./rules.ts";

export type Challenge = {
  readonly choice: FreeChoice;
  readonly seed: number;
  readonly result: DailyResult;
};

/** Of the text. Old links must stay readable, or be refused. */
const VERSION = "2";

/** Two people on one device have no result to beat. */
export const canChallenge = ({ opponent }: FreeChoice): boolean => opponent !== "human";

export const challengeCode = (rules: Rules, def: LadderDef, challenge: Challenge): string =>
  [...fieldsOf(def, challenge), printOf(rules, def, challenge)].join(".");

/** Ids have neither dots nor underscores, and all the others are numbers. */
function fieldsOf(def: LadderDef, { choice, seed, result }: Challenge): string[] {
  const { own, other, place, size, opponent, law = "", army = [], drawn, order = "" } = choice;
  const custom = size === def.custom?.id;
  return [
    ...[VERSION, own, other, place, size, opponent, law],
    custom ? army.map(({ role, rank }) => `${role}-${rank}`).join("_") : "",
    custom && drawn ? "1" : "0",
    order,
    String(seed),
    ...[Number(result.won), result.rounds, result.left, result.all, result.health].map(String),
  ];
}

/** `same`: false if the other device draws this battle in another way, because one of them has an older version. */
export function readChallenge(
  rules: Rules,
  def: LadderDef,
  code: string,
): (Challenge & { readonly same: boolean }) | null {
  const parts = code.split(".");
  const print = parts.pop();
  const [, own, other, place, size, opponent, law, army = "", drawn, order, seed, won, ...numbers] = parts;
  const [rounds, left, all, health] = numbers.map(Number);
  const slots = army.split("_").map((slot) => slot.split("-").map(Number));
  const result = readResult({ won: won === "1", rounds, left, all, health });
  if (!result || !def.free) return null;
  const choice = readFreeChoice(rules, def, {
    ...{ own, other, place, size, opponent, law, order, drawn: drawn === "1" },
    army: slots.map(([role, rank]) => ({ role, rank })),
  });
  const challenge = { choice, seed: Number(seed) >>> 0, result };
  // Whatever is unknown here was replaced by something else: then it would be another battle
  if (!canChallenge(choice) || fieldsOf(def, challenge).join(".") !== parts.join(".")) return null;
  return { ...challenge, same: printOf(rules, def, challenge) === print };
}

/** Who stands where on which ground, what they can do, and when the edge closes in. */
function printOf(rules: Rules, def: LadderDef, { choice, seed }: Pick<Challenge, "choice" | "seed">): string {
  const { battle } = freeBattle(rules, def, choice, seed);
  const squads = battle?.squads.map(({ unit, hex }) => [hex, unitDef(rules, unit)]);
  let print = 0;
  for (const letter of JSON.stringify([
    squads,
    battle?.board,
    battle?.obstacles,
    battle?.closing,
    battle?.calls,
  ]))
    print = (Math.imul(print, 31) + letter.charCodeAt(0)) >>> 0;
  return print.toString(36);
}
