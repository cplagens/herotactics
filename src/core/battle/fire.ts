// Burning ground (GAME_DESIGN §6): blasts leave it behind, and after a while it goes out by itself.
import type { BurnDef } from "../../story/types.ts";
import type { BattleEvent } from "../commands.ts";
import { type Hex, type HexKey, hexKey, neighbours } from "../hex.ts";
import { obstacleDef, type Rules, terrainDef } from "../rules.ts";
import { withTerrain } from "./closing.ts";
import type { BattleState, Fire, Fires } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** Fires do not add up: the higher harm and the longer time count. */
export function withFire(fires: Fires, hexes: readonly Hex[], { harm, until }: Fire): Fires {
  const lit = hexes.map((hex): [HexKey, Fire] => {
    const old = fires[hexKey(hex)];
    const fire = { harm: Math.max(harm, old?.harm ?? 0), until: Math.max(until, old?.until ?? 0) };
    return [hexKey(hex), fire];
  });
  return { ...fires, ...Object.fromEntries(lit) };
}

/** Without what lies on this hex: it goes down with the ground. */
export function cleared(battle: BattleState, hex: Hex): BattleState {
  const { [hexKey(hex)]: _fire, ...fires } = battle.fires;
  const { [hexKey(hex)]: _trap, ...traps } = battle.traps;
  return { ...battle, fires, traps };
}

/**
 * Only where somebody could stand: a chasm has nothing that burns. What is made of wood burns down and sets fire to everything
 * around it, and so on. So does undergrowth, all at once.
 */
export function ignite(rules: Rules, before: BattleState, area: readonly Hex[], burn: BurnDef): Step {
  let battle = before;
  const events: BattleEvent[] = [];
  const areas = [{ hexes: area, burn }];
  // Grows while it is walked through
  for (const { hexes: reached, burn: by } of areas) {
    for (const hex of reached) {
      const { [hexKey(hex)]: obstacle, ...obstacles } = battle.obstacles;
      const wood = obstacle === undefined ? undefined : obstacleDef(rules, obstacle).burns;
      if (obstacle === undefined || !wood) continue;
      battle = { ...battle, obstacles };
      events.push({ type: "obstacleBroken", obstacle, hex, burnt: true });
      areas.push({ hexes: [hex, ...neighbours(hex)], burn: wood });
    }
    const grown = undergrowth(rules, battle, reached);
    if (grown) {
      const { hexes, burns } = grown;
      battle = { ...battle, board: withTerrain(battle.board, hexes, burns.to) };
      events.push({ type: "groundBurnt", hexes, to: burns.to });
      const around = new Map([...hexes, ...hexes.flatMap(neighbours)].map((hex) => [hexKey(hex), hex]));
      areas.push({ hexes: [...around.values()], burn: burns });
    }
    const hexes = reached.filter((hex) => {
      const field = battle.board[hexKey(hex)];
      return field && terrainDef(rules, field.terrain).moveCost !== null && !battle.obstacles[hexKey(hex)];
    });
    if (hexes.length === 0) continue;
    const fire = { harm: by.harm, until: battle.round + by.rounds };
    battle = { ...battle, fires: withFire(battle.fires, hexes, fire) };
    events.push({ type: "fireSpread", hexes, ...fire });
  }
  return { battle, events };
}

/** Everything that burns down with one of these hexes because it hangs together. Null: nothing here does. */
function undergrowth(rules: Rules, { board }: BattleState, reached: readonly Hex[]) {
  const burnsOf = (hex: Hex) => {
    const field = board[hexKey(hex)];
    return field && terrainDef(rules, field.terrain).burns;
  };
  const first = reached.find(burnsOf);
  const burns = first && burnsOf(first);
  if (!burns) return null;
  const hexes = reached.filter((hex) => burnsOf(hex)?.to === burns.to);
  const seen = new Set(hexes.map(hexKey));
  // Grows while it is walked through
  for (const hex of hexes) {
    for (const next of neighbours(hex)) {
      if (seen.has(hexKey(next)) || burnsOf(next)?.to !== burns.to) continue;
      seen.add(hexKey(next));
      hexes.push(next);
    }
  }
  return { hexes, burns };
}

/** A round has begun: puts out those whose time is up. */
export function endFires(battle: BattleState): Step {
  const entries = Object.entries(battle.fires) as [HexKey, Fire][];
  const over = entries.filter(([, { until }]) => until < battle.round);
  if (over.length === 0) return { battle, events: [] };
  const left = entries.filter(([, { until }]) => until >= battle.round);
  const hexes = over.flatMap(([key]) => battle.board[key]?.hex ?? []);
  return { battle: { ...battle, fires: Object.fromEntries(left) }, events: [{ type: "firesOut", hexes }] };
}
