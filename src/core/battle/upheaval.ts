// The ground breaks around somebody who is close to defeat (GAME_DESIGN §6). Nothing of it is kept: it happens with the
// loss that leads below half of the health, so also a second time if somebody has healed in between.
import type { UpheavalDef } from "../../story/types.ts";
import type { BattleEvent } from "../commands.ts";
import { distance, hexKey } from "../hex.ts";
import { obstacleDef, type Rules, terrainDef, unitDef } from "../rules.ts";
import { withTerrain } from "./closing.ts";
import { hurtByGround } from "./effects.ts";
import { ignite } from "./fire.ts";
import { type BattleState, findSquad, isStanding, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** `before`: when all of them were as they were last looked at. */
export function breakGround(rules: Rules, before: BattleState, now: BattleState): Step {
  let battle = now;
  const events: BattleEvent[] = [];
  for (const { id, unit, health } of before.squads) {
    const { upheaval, health: whole } = unitDef(rules, unit);
    if (!upheaval || health * 2 < whole) continue;
    const squad = findSquad(battle, id);
    if (!squad || !isStanding(squad) || squad.health * 2 >= whole) continue;
    const step = breakAround(rules, battle, squad, upheaval);
    battle = step.battle;
    events.push(...step.events);
  }
  return { battle, events };
}

/** Everywhere around the squad where somebody could stand, but not below itself: it has to stand somewhere. */
function breakAround(rules: Rules, before: BattleState, squad: Squad, upheaval: UpheavalDef): Step {
  const to = upheaval.to ?? null;
  const hexes = Object.values(before.board).flatMap(({ hex, terrain }) => {
    const away = distance(hex, squad.hex);
    if (away === 0 || away > upheaval.radius || terrain === to) return [];
    const obstacle = before.obstacles[hexKey(hex)];
    const wood = upheaval.burn && obstacle !== undefined && obstacleDef(rules, obstacle).burns;
    return terrainDef(rules, terrain).moveCost === null || (obstacle !== undefined && !wood) ? [] : [hex];
  });
  if (hexes.length === 0) return { battle: before, events: [] };
  let battle = before;
  const events: BattleEvent[] = [{ type: "groundBroke", squad: squad.id, hexes, to }];
  if (to !== null) {
    battle = { ...before, board: withTerrain(before.board, hexes, to) };
  }
  if (upheaval.burn) {
    const lit = ignite(rules, battle, hexes, upheaval.burn);
    battle = lit.battle;
    events.push(...lit.events);
  }
  const places = new Set(hexes.map(hexKey));
  for (const { id, hex } of battle.squads.filter(isStanding)) {
    if (!places.has(hexKey(hex))) continue;
    const hurt = hurtByGround(rules, battle, id);
    battle = hurt.battle;
    events.push(...hurt.events);
  }
  return { battle, events };
}
