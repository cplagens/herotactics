// Battles in which the enemies come wave by wave (GAME_DESIGN §6). The next one is there as soon as nobody of the last is
// left, and after some rounds in any case. Whoever has cleared the field gets a rest and may give an order again.
import type { BattleEvent } from "../commands.ts";
import { hexKey } from "../hex.ts";
import { moveCostOf, type Rules, unitDef } from "../rules.ts";
import { deploy } from "../world/deploy.ts";
import {
  type BattleState,
  isStanding,
  type Placement,
  type Side,
  type Squad,
  squadOf,
  type Waves,
} from "./state.ts";

/** Always against this side, and from its edge. */
const COMING: Side = "defender";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };

/** `begins`: a round has just begun. Null if nobody comes now. */
export function nextWave(rules: Rules, battle: BattleState, begins: boolean): Step | null {
  const { waves, round, squads } = battle;
  const [wave, ...others] = waves?.coming ?? [];
  if (!waves || !wave) return null;
  const standing = squads.filter(isStanding);
  const own = standing.filter(({ side }) => side !== COMING);
  const cleared = own.length === standing.length;
  if (own.length === 0 || (!cleared && !(begins && round >= waves.since + waves.every))) return null;

  // Not before the next round: there is time to look at them
  const fresh = placed(rules, battle, wave).map((one) => ({ ...squadOf(rules, COMING, one), acted: true }));
  const came: BattleEvent = {
    ...{ type: "waveCame", side: COMING, squads: fresh, number: waves.all - others.length },
    orders: cleared ? waves.orders : null,
  };
  let after = afterWave(battle, came);
  const events: BattleEvent[] = [came];
  for (const { id, unit, health: before } of cleared ? own : []) {
    const amount = Math.min(waves.rest, unitDef(rules, unit).health - before);
    if (amount <= 0) continue;
    const health = before + amount;
    after = { ...after, squads: after.squads.map((one) => (one.id === id ? { ...one, health } : one)) };
    events.push({ type: "squadHealed", squad: id, target: id, amount, health });
  }
  return { battle: after, events };
}

/** As many as there is room for, where nobody stands already. */
function placed(rules: Rules, battle: BattleState, wave: Waves["coming"][number]): Placement[] {
  const taken = new Set(battle.squads.filter(isStanding).map(({ hex }) => hexKey(hex)));
  const free = new Map(
    Object.values(battle.board)
      .filter(({ hex }) => !taken.has(hexKey(hex)) && !battle.obstacles[hexKey(hex)])
      .map((field) => [hexKey(field.hex), field]),
  );
  const army = wave.map(({ id, unit }) => ({ id, unit, health: unitDef(rules, unit).health }));
  for (let count = army.length; count > 0; count--) {
    try {
      return deploy(rules, free, COMING, army.slice(0, count));
    } catch {
      // Somebody stands in the way of the last one: that one stays out
    }
  }
  // The whole edge is full of others: then anywhere
  const [first] = army;
  const field = [...free.values()].find(
    ({ terrain }) => first && moveCostOf(rules, first.unit, terrain) !== null,
  );
  return first && field ? [{ ...first, hex: field.hex }] : [];
}

/** Also for the display, which knows only the event. */
export function afterWave(
  battle: BattleState,
  { side, squads, orders }: Extract<BattleEvent, { type: "waveCame" }>,
): BattleState {
  const { waves } = battle;
  if (!waves) return battle;
  const other = side === "defender" ? "attacker" : "defender";
  return {
    ...battle,
    squads: [...battle.squads, ...squads],
    waves: {
      ...{ ...waves, since: battle.round, coming: waves.coming.slice(1) },
      // Whoever has not taken anything from the last offer gets a new one
      ...(orders !== null && waves.boons[0] && { offer: waves.boons[0], boons: waves.boons.slice(1) }),
    },
    orders: orders === null ? battle.orders : { ...battle.orders, [other]: orders },
  };
}
