// Catalogue of abilities (ARCHITECTURE §7.2, GAME_DESIGN §6). Stories choose from it and set the values.
// Never answered by a counterattack. Only a blast depends on luck, all other effects are exact.
import type { AbilityDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { CLIFF } from "../ground.ts";
import { distance, type Hex, hexKey, line, sameHex } from "../hex.ts";
import { moveCostOf, type Rules, terrainDef, unitDef } from "../rules.ts";
import { blastDamageOf } from "./attack.ts";
import { barrier } from "./barrier.ts";
import { hurt, hurtByGround, isSlippery, routed } from "./effects.ts";
import { arrive, farEnd } from "./gate.ts";
import { evenLuck, type Luck } from "./luck.ts";
import { explode, hexesAround } from "./obstacles.ts";
import { type BattleState, changeSquad, heightAt, isBarred, isStanding, type Squad } from "./state.ts";
import { isTrapped, setTrap } from "./trap.ts";

/** Health lost per level of a fall. */
const FALL_DAMAGE = 3;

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
      return unitDef(rules, target.unit).steady ? "steady" : shove(rules, battle, squad, target, ability);
    case "shield":
      return target.side === squad.side ? shield(battle, squad, target, ability) : "noTarget";
    case "heal":
      return target.side === squad.side ? heal(rules, battle, squad, target, ability) : "noTarget";
    case "poison":
      return target.side === squad.side ? "noTarget" : poison(battle, squad, target, ability);
  }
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

/** Moves the target along the line between the two until something is in the way. A fall, a trap or a gate ends it. */
function shove(
  rules: Rules,
  before: BattleState,
  squad: Squad,
  target: Squad,
  ability: Use<"pull" | "push">,
): Effect | RuleError {
  const path: Hex[] = [target.hex];
  let at = target.hex;
  let drop = 0;
  for (const next of shoveLine(squad.hex, target.hex, ability)) {
    // Its force is spent: from here on only ice carries further
    if (path.length > ability.distance && !isSlippery(rules, before, at)) break;
    const field = before.board[hexKey(next)];
    if (!field || before.obstacles[hexKey(next)]) break;
    if (moveCostOf(rules, target.unit, field.terrain) === null) {
      if (!terrainDef(rules, field.terrain).chasm) break;
      path.push(next);
      return plunge(before, squad, target, path);
    }
    if (isBarred(before, target.side, hexKey(next))) break;
    if (before.squads.some((other) => isStanding(other) && sameHex(other.hex, next))) break;
    const climb = field.height - heightAt(before, at);
    if (climb >= CLIFF) break;
    path.push(next);
    at = next;
    if (climb <= -CLIFF) {
      drop = -climb;
      break;
    }
    if (isTrapped(before, target.side, hexKey(next)) || farEnd(rules, before, next)) break;
  }
  if (path.length === 1) return "noEffect";

  const battle = changeSquad(before, target.id, { hex: at });
  const events: BattleEvent[] = [{ type: "squadShoved", squad: squad.id, target: target.id, path }];
  const fall = drop > 0 ? hurt(battle, target.id, drop * FALL_DAMAGE) : null;
  if (fall) {
    events.push(
      { type: "squadFell", squad: target.id, deep: false, ...fall.loss },
      ...routed(fall.loss.health, target.id),
    );
  }
  const caught = arrive(rules, fall?.battle ?? battle, target.id);
  const landed = hurtByGround(rules, caught.battle, target.id);
  return { battle: landed.battle, events: [...events, ...caught.events, ...landed.events] };
}

/** Over the edge: neither health nor shield help. */
function plunge(before: BattleState, squad: Squad, target: Squad, path: readonly Hex[]): Effect {
  const hex = path.at(-1) ?? target.hex;
  const loss = { damage: target.health, absorbed: target.shield, health: 0 };
  return {
    battle: changeSquad(before, target.id, { hex, health: 0, shield: 0 }),
    events: [
      { type: "squadShoved", squad: squad.id, target: target.id, path },
      { type: "squadFell", squad: target.id, deep: true, ...loss },
      ...routed(0, target.id),
    ],
  };
}

/** Longer than any board: how far somebody can slide at most. */
const SLIDE = 40;

/** The hexes the target would pass, nearest first, also those that only a slide leads to. */
function shoveLine(from: Hex, target: Hex, ability: Use<"pull" | "push">): Hex[] {
  if (ability.use === "pull") return line(target, from).slice(1);
  // Extended by whole multiples, so that the line passes exactly through the target
  const factor = 1 + ability.distance + SLIDE;
  const end = { q: from.q + (target.q - from.q) * factor, r: from.r + (target.r - from.r) * factor };
  const start = distance(from, target) + 1;
  return line(from, end).slice(start, start + ability.distance + SLIDE);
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
