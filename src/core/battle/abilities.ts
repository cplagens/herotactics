// Catalogue of abilities (ARCHITECTURE §7.2, GAME_DESIGN §6). Stories choose from it and set the values.
// Never answered by a counterattack. Only a blast depends on luck, all other effects are exact.
import type { AbilityDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { distance, type Hex, hexKey, sameHex } from "../hex.ts";
import { moveCostOf, type Rules, unitDef } from "../rules.ts";
import { blastDamageOf } from "./attack.ts";
import { barrier } from "./barrier.ts";
import { carry } from "./current.ts";
import { evenLuck, type Luck } from "./luck.ts";
import { explode, hexesAround } from "./obstacles.ts";
import { shove } from "./shove.ts";
import { type BattleState, changeSquad, findSquad, isStanding, type Squad } from "./state.ts";
import { setTrap } from "./trap.ts";

export type Effect = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };
type Use<Name extends AbilityDef["use"]> = Extract<AbilityDef, { use: Name }>;

/** The battle after the ability, or why it cannot be used like this. `index` counts the abilities of the unit. */
export function applyAbility(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  index: number,
  hex: Hex,
  luck: Luck,
): Effect | RuleError {
  const ability = unitDef(rules, squad.unit).abilities?.[index];
  if (!ability) return "noAbility";
  if (squad.reload[index]) return "reloading";
  const effect = applyEffect(rules, battle, squad, ability, hex, luck);
  if (typeof effect === "string" || !ability.reload) return effect;
  // One more than the pause: the start of the next turn already counts one down
  const pause = ability.reload + 1;
  const reload = squad.reload.map((turns, position) => (position === index ? pause : turns));
  return { ...effect, battle: changeSquad(effect.battle, squad.id, { reload }) };
}

/** What an ability or a spell with these values does to the hex. */
export function applyEffect(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  ability: AbilityDef,
  hex: Hex,
  luck: Luck,
): Effect | RuleError {
  if (!battle.board[hexKey(hex)]) return "noTarget";
  if (distance(squad.hex, hex) > (ability.range ?? unitDef(rules, squad.unit).range)) return "outOfRange";

  if (ability.use === "changeTerrain") return changeTerrain(rules, battle, squad, ability, hex);
  if (ability.use === "barrier") return barrier(battle, squad, ability, hex);
  if (ability.use === "trap") return setTrap(rules, battle, squad, ability, hex);
  if (ability.use === "blast") return blast(rules, battle, squad, ability, hex, luck);
  const target = battle.squads.find((other) => isStanding(other) && sameHex(other.hex, hex));
  if (!target) return "noTarget";
  switch (ability.use) {
    // Friend or foe: moving an own squad out of danger is as useful as moving an enemy into it
    case "pull":
    case "push":
      if (target.id === squad.id) return "noTarget";
      if (unitDef(rules, target.unit).steady) return "steady";
      return withCurrent(rules, target, shove(rules, battle, squad, target, ability));
    case "shield":
      return target.side === squad.side ? shield(battle, squad, target, ability) : "noTarget";
    case "heal":
      return target.side === squad.side ? heal(rules, battle, squad, target, ability) : "noTarget";
    case "poison":
      return target.side === squad.side ? "noTarget" : poison(battle, squad, target, ability);
  }
}

/** Shoved into a current, it goes on from there. */
function withCurrent(rules: Rules, { id, hex }: Squad, shoved: Effect | RuleError): Effect | RuleError {
  if (typeof shoved === "string") return shoved;
  const there = findSquad(shoved.battle, id);
  const carried = there && !sameHex(there.hex, hex) ? carry(rules, shoved.battle, id) : null;
  return carried ? { battle: carried.battle, events: [...shoved.events, ...carried.events] } : shoved;
}

/** Every way to use an ability that has an effect, in a fixed order. */
export function abilityTargets(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
): { ability: number; target: Hex }[] {
  const { abilities = [] } = unitDef(rules, squad.unit);
  return abilities.flatMap((def, ability) =>
    hexesInRange(rules, battle, squad, def)
      .filter((hex) => typeof applyAbility(rules, battle, squad, ability, hex, evenLuck) !== "string")
      .map((target) => ({ ability, target })),
  );
}

/** Where trying an ability or a spell is worth it at all: the AI asks for every state it looks at. */
export function hexesInRange(rules: Rules, battle: BattleState, squad: Squad, ability: AbilityDef): Hex[] {
  const range = ability.range ?? unitDef(rules, squad.unit).range;
  return Object.values(battle.board)
    .map(({ hex }) => hex)
    .filter((hex) => distance(squad.hex, hex) <= range);
}

function changeTerrain(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  { from, to }: Use<"changeTerrain">,
  hex: Hex,
): Effect | RuleError {
  const key = hexKey(hex);
  const field = battle.board[key];
  if (!field || field.terrain === to || !from.includes(field.terrain)) return "noEffect";
  // Otherwise a single action could trap a squad or take it out of the battle
  const occupant = battle.squads.find((other) => isStanding(other) && sameHex(other.hex, hex));
  if (occupant && moveCostOf(rules, occupant.unit, to) === null) return "occupied";
  return {
    battle: { ...battle, board: { ...battle.board, [key]: { ...field, terrain: to } } },
    events: [{ type: "terrainChanged", squad: squad.id, hex: field.hex, from: field.terrain, to }],
  };
}

/** Shields do not add up: the stronger one counts. */
function shield(
  battle: BattleState,
  squad: Squad,
  target: Squad,
  { amount }: Use<"shield">,
): Effect | RuleError {
  if (target.shield >= amount) return "noEffect";
  return {
    battle: changeSquad(battle, target.id, { shield: amount }),
    events: [{ type: "squadShielded", squad: squad.id, target: target.id, shield: amount }],
  };
}

function heal(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Squad,
  ability: Use<"heal">,
): Effect | RuleError {
  const amount = Math.min(ability.amount, unitDef(rules, target.unit).health - target.health);
  if (amount <= 0) return "noEffect";
  const health = target.health + amount;
  return {
    battle: changeSquad(battle, target.id, { health }),
    events: [{ type: "squadHealed", squad: squad.id, target: target.id, amount, health }],
  };
}

/** Poisons do not add up: the higher damage and the longer duration count. */
function poison(
  battle: BattleState,
  squad: Squad,
  target: Squad,
  ability: Use<"poison">,
): Effect | RuleError {
  const old = target.poison ?? { damage: 0, turns: 0 };
  const damage = Math.max(old.damage, ability.amount);
  const turns = Math.max(old.turns, ability.turns);
  if (damage === old.damage && turns === old.turns) return "noEffect";
  return {
    battle: changeSquad(battle, target.id, { poison: { damage, turns } }),
    events: [{ type: "squadPoisoned", squad: squad.id, target: target.id, damage, turns }],
  };
}

/** Friend or foe, but only with an enemy among them. All hits count from the battle before the blast. */
function blast(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  { radius, attack, burn }: Use<"blast">,
  center: Hex,
  luck: Luck,
): Effect | RuleError {
  // Keeps the user alive too, unless the blast sets off something else
  if (distance(squad.hex, center) <= radius) return "tooClose";
  const targets = battle.squads.filter((other) => isStanding(other) && distance(other.hex, center) <= radius);
  if (targets.every((other) => other.side === squad.side)) return "noEffect";

  // Built anew: the hex comes from a command
  const target = { q: center.q, r: center.r };
  const hexes = hexesAround(battle, target, radius);
  const damage = (other: Squad) => blastDamageOf(rules, battle, squad, other, attack);
  const after = explode(rules, battle, squad, { hexes, damage, ...(burn && { burn }) }, luck);
  return {
    ...after,
    events: [{ type: "areaStruck", squad: squad.id, target, hexes }, ...after.events],
  };
}
