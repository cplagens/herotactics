// Squads that come later (GAME_DESIGN §6): the fastest of both sides ride around the field and are there from a given round on, in
// the middle of the two long edges. Everybody knows who, when and where.
import type { ReservesDef } from "../../story/types.ts";
import type { BattleEvent } from "../commands.ts";
import { distance, fromOffset, type Hex, hexKey, toOffset } from "../hex.ts";
import { moveCostOf, type Rules, terrainDef, unitDef } from "../rules.ts";
import { type BattleState, isStanding, type Side, type Squad } from "./state.ts";

type Step = { readonly battle: BattleState; readonly events: readonly BattleEvent[] };
const SIDES: readonly Side[] = ["attacker", "defender"];

/** Also those who are still on their way. */
export const everybody = ({
  squads,
  reserves,
}: Pick<BattleState, "squads" | "reserves">): readonly Squad[] =>
  reserves ? [...squads, ...reserves.squads] : squads;

export const awaits = ({ reserves }: Pick<BattleState, "reserves">, side: Side): boolean =>
  reserves?.squads.some((one) => one.side === side) ?? false;

/** Who rides: of each side one of every `part`, the fastest first. Among equals the later one, because the first ones lead. */
export function ridersOf(rules: Rules, squads: readonly Squad[], { part }: ReservesDef): ReadonlySet<Squad> {
  return new Set(
    SIDES.flatMap((side) => {
      const own = squads.filter((one) => one.side === side);
      const speedOf = ({ unit }: Squad) => unitDef(rules, unit).speed;
      return own
        .toReversed()
        .sort((a, b) => speedOf(b) - speedOf(a))
        .slice(0, Math.floor(own.length / part));
    }),
  );
}

/** Where each of them would come now, in their order: as close to the middle of the edge as there is room. */
export function landingsOf(rules: Rules, battle: BattleState): readonly { squad: Squad; hex: Hex }[] {
  const { reserves, board, obstacles } = battle;
  if (!reserves) return [];
  const fields = Object.values(board);
  const places = fields.map(({ hex }) => toOffset(hex));
  const columns = Math.max(...places.map(({ column }) => column)) + 1;
  const rows = Math.max(...places.map(({ row }) => row)) + 1;
  const middle = Math.floor(columns / 2);
  const taken = new Set(battle.squads.filter(isStanding).map(({ hex }) => hexKey(hex)));
  return reserves.squads.flatMap((squad) => {
    // Turned half around the board is the same, and so are the two doors and what is chosen among equals
    const first = squad.side === "attacker";
    const door = first ? fromOffset(middle, 0) : fromOffset(columns - 1 - middle, rows - 1);
    const sign = first ? 1 : -1;
    const [field] = fields
      .filter(({ hex, terrain }) => {
        const free = !taken.has(hexKey(hex)) && obstacles[hexKey(hex)] === undefined;
        return free && moveCostOf(rules, squad.unit, terrain) !== null && !terrainDef(rules, terrain).harm;
      })
      .sort(
        ({ hex: a }, { hex: b }) =>
          distance(a, door) - distance(b, door) || sign * (a.r - b.r) || sign * (a.q - b.q),
      );
    if (!field) return [];
    taken.add(hexKey(field.hex));
    return [{ squad, hex: field.hex }];
  });
}

/** `begins`: a round has just begun. A side that has nobody else left calls them at once. */
export function callReserves(rules: Rules, before: BattleState, begins: boolean): Step {
  const { reserves, round } = before;
  if (!reserves) return { battle: before, events: [] };
  const now = begins && round >= reserves.from;
  const called = SIDES.filter(
    (side) =>
      awaits(before, side) &&
      (now || !before.squads.some((squad) => squad.side === side && isStanding(squad))),
  );
  if (called.length === 0) return { battle: before, events: [] };
  const landings = landingsOf(rules, before);
  let battle = before;
  const events: BattleEvent[] = [];
  for (const side of called) {
    const squads = landings.flatMap(({ squad, hex }) => (squad.side === side ? [{ ...squad, hex }] : []));
    const came = { type: "reservesCame", side, squads } as const;
    events.push(came);
    battle = afterReserves(battle, came);
  }
  return { battle, events };
}

/** Also for the display, which knows only the event. */
export function afterReserves(
  battle: BattleState,
  { side, squads }: Extract<BattleEvent, { type: "reservesCame" }>,
): BattleState {
  const later = battle.reserves?.squads.filter((one) => one.side !== side) ?? [];
  return {
    ...battle,
    squads: [...battle.squads, ...squads],
    reserves: battle.reserves && later.length > 0 ? { ...battle.reserves, squads: later } : null,
  };
}
