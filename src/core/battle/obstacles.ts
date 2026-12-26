// What stands on the board besides squads (GAME_DESIGN §6): kicking and shooting at it, and what goes off then.
import type { BurnDef } from "../../story/types.ts";
import type { BattleEvent, RuleError } from "../commands.ts";
import { distance, type Hex, type HexKey, hexKey } from "../hex.ts";
import { obstacleDef, type Rules, terrainDef } from "../rules.ts";
import { burstDamageOf, shootsTo } from "./attack.ts";
import { freeCaptive } from "./captive.ts";
import { hurt, isSlippery, routed } from "./effects.ts";
import { afterFiring, boltPath, type EngineDef } from "./engine.ts";
import { ignite } from "./fire.ts";
import { pullLever } from "./lever.ts";
import { openChest } from "./loot.ts";
import { evenLuck, type Luck, withLuck } from "./luck.ts";
import { type BattleState, heightAt, isStanding, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** Hexes of obstacles the squad can do something to from where it stands. */
export function obstacleTargets(rules: Rules, battle: BattleState, squad: Squad): Hex[] {
  return (Object.keys(battle.obstacles) as HexKey[])
    .flatMap((key) => battle.board[key]?.hex ?? [])
    .filter((hex) => typeof hitObstacle(rules, battle, squad, hex, evenLuck) !== "string");
}

export function hitObstacle(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  target: Hex,
  luck: Luck,
): Step | RuleError {
  const id = battle.obstacles[hexKey(target)];
  if (!id) return "noTarget";
  // Built anew: the hex comes from a command
  const hex = { q: target.q, r: target.r };
  const { roll, blast, lever, loot, captive, fires } = obstacleDef(rules, id);
  const away = distance(squad.hex, hex);
  if (lever) return away === 1 ? pullLever(rules, battle, squad, { obstacle: id, hex, lever }) : "outOfRange";
  if (loot) return away === 1 ? openChest(battle, squad, { obstacle: id, hex, loot }) : "outOfRange";
  if (captive)
    return away === 1 ? freeCaptive(rules, battle, squad, { obstacle: id, hex, captive }) : "outOfRange";
  if (fires)
    return away === 1 ? fire(rules, battle, squad, { obstacle: id, hex, fires }, luck) : "outOfRange";
  if (away === 1 && roll) return kick(rules, battle, squad, id, hex, roll, luck);
  if (away > 1 && !shootsTo(rules, battle, squad, hex)) return "outOfRange";
  if (!blast) return "noEffect";
  return away <= blast.radius ? "tooClose" : burst(rules, battle, squad, hex, true, luck);
}

/** Straight away from the squad until its way is over or something is in it. Only against that, or in fire, it goes off. */
function kick(
  rules: Rules,
  before: BattleState,
  squad: Squad,
  id: string,
  start: Hex,
  roll: number,
  luck: Luck,
): Step | RuleError {
  const step = { q: start.q - squad.hex.q, r: start.r - squad.hex.r };
  const path: Hex[] = [start];
  let at = start;
  let [struck, lost, lit] = [false, false, false];
  while ((path.length <= roll || isSlippery(rules, before, at)) && !lost) {
    const next = { q: at.q + step.q, r: at.r + step.r };
    const key = hexKey(next);
    const field = before.board[key];
    if (!field || field.height > heightAt(before, at)) break;
    struck =
      before.obstacles[key] !== undefined ||
      before.squads.some((other) => isStanding(other) && hexKey(other.hex) === key);
    if (struck) break;
    const { moveCost, chasm } = terrainDef(rules, field.terrain);
    if (moveCost === null && !chasm) break;
    lost = chasm === true;
    path.push(next);
    at = next;
    lit = !lost && before.fires[hexKey(next)] !== undefined && obstacleDef(rules, id).blast !== undefined;
    if (lit) break;
  }
  const goesOff = lit || (struck && obstacleDef(rules, id).blast !== undefined);
  // Not in front of one's own feet
  if (path.length === 1) return goesOff ? "tooClose" : "noRoom";

  const { [hexKey(start)]: _, ...others } = before.obstacles;
  const obstacles = lost ? others : { ...others, [hexKey(at)]: id };
  const battle = { ...before, obstacles };
  const rolled: BattleEvent = { type: "obstacleRolled", squad: squad.id, obstacle: id, path, lost };
  if (!goesOff) return { battle, events: [rolled] };
  const after = burst(rules, battle, squad, at, false, luck);
  return { ...after, events: [rolled, ...after.events] };
}

/** Everybody on the way of the bolt is hit, and what it strikes goes off or breaks as by any blast. */
function fire(
  rules: Rules,
  before: BattleState,
  squad: Squad,
  { obstacle, hex, fires }: { obstacle: string; hex: Hex; fires: EngineDef },
  luck: Luck,
): Step | RuleError {
  const hexes = boltPath(before, squad.hex, hex, fires);
  const damage = (other: Squad) => burstDamageOf(rules, before, other, fires.attack);
  const { leaves } = fires;
  const struck = explode(rules, afterFiring(before, { hex, leaves }), squad, { hexes, damage }, luck);
  // A bolt into the void would only be a mistake
  if (struck.events.length === 0) return "noEffect";
  const fired: BattleEvent = { type: "engineFired", squad: squad.id, obstacle, hex, hexes, leaves };
  return { battle: struck.battle, events: [fired, ...struck.events] };
}

export function hexesAround(battle: BattleState, center: Hex, radius: number): Hex[] {
  return Object.values(battle.board)
    .map(({ hex }) => hex)
    .filter((hex) => distance(hex, center) <= radius);
}

type Area = {
  readonly hexes: readonly Hex[];
  readonly damage: (target: Squad) => number;
  /** Only a shot at the obstacle that stands there. */
  readonly shot?: boolean;
  readonly burn?: BurnDef;
};

/** The obstacle on this hex goes off. */
function burst(rules: Rules, battle: BattleState, squad: Squad, hex: Hex, shot: boolean, luck: Luck): Step {
  return explode(rules, battle, squad, { hexes: [hex], damage: () => 0, shot }, luck);
}

/**
 * Whatever `first` reaches: squads are hurt, obstacles break or go off, and those reach further. However many blasts
 * reach a squad, only the strongest counts. All of it is worked out from the battle before.
 */
export function explode(rules: Rules, before: BattleState, squad: Squad, first: Area, luck: Luck): Step {
  const areas: Area[] = [first];
  const events: BattleEvent[] = [];
  const obstacles = { ...before.obstacles };
  // Grows while it is walked through
  for (const { hexes, shot = false } of areas) {
    for (const hex of hexes) {
      const obstacle = obstacles[hexKey(hex)];
      if (!obstacle) continue;
      const { blast, breaks } = obstacleDef(rules, obstacle);
      if (!blast && !breaks) continue;
      delete obstacles[hexKey(hex)];
      if (!blast) {
        events.push({ type: "obstacleBroken", obstacle, hex });
        continue;
      }
      const reached = hexesAround(before, hex, blast.radius);
      const damage = (other: Squad) => burstDamageOf(rules, before, other, blast.attack);
      areas.push({ hexes: reached, damage, ...(blast.burn && { burn: blast.burn }) });
      events.push({ type: "obstacleBurst", squad: squad.id, obstacle, hex, hexes: reached, shot });
    }
  }
  let battle: BattleState = events.length > 0 ? { ...before, obstacles } : before;
  const strongest = strongestHits(before, areas);
  for (const other of before.squads) {
    const damage = strongest.get(other.id);
    if (!damage) continue;
    const hit = hurt(battle, other.id, withLuck(before, damage, luck, false));
    battle = hit.battle;
    events.push(
      { type: "squadHit", squad: squad.id, target: other.id, ...hit.loss, counter: false },
      ...routed(hit.loss.health, other.id),
    );
  }
  for (const { hexes, burn } of areas) {
    if (!burn) continue;
    const lit = ignite(rules, battle, hexes, burn);
    battle = lit.battle;
    events.push(...lit.events);
  }
  return { battle, events };
}

function strongestHits({ squads }: BattleState, areas: readonly Area[]): Map<string, number> {
  const strongest = new Map<string, number>();
  for (const { hexes, damage } of areas) {
    const reached = new Set(hexes.map(hexKey));
    for (const other of squads) {
      if (!isStanding(other) || !reached.has(hexKey(other.hex))) continue;
      strongest.set(other.id, Math.max(strongest.get(other.id) ?? 0, damage(other)));
    }
  }
  return strongest;
}
