// Which order each side brings into a battle of a ladder (GAME_DESIGN §6): the player chooses, the enemies are drawn.
import type { LadderDef, OrderDef } from "../story/types.ts";
import type { LadderState } from "./ladder.ts";
import { createRng, seedRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { FactionId } from "./state.ts";

type Factions = Pick<Rules, "factions">;

/** All of a faction, the usual one first. */
export const ordersOf = ({ factions }: Factions, faction: FactionId): readonly OrderDef[] =>
  factions.find(({ id }) => id === faction)?.orders ?? [];

/** How many orders each side can give in the next battle. */
export const ordersIn = (
  { orders }: LadderDef,
  { division = 0, won }: Pick<LadderState, "division" | "won">,
): number => (orders && (division > 0 || won + 1 >= orders.from) ? 1 : 0);

/** At first there is only one, so that everybody gets to know that. */
const canChoose = ({ orders }: LadderDef, { division = 0, won }: LadderState): boolean =>
  orders !== undefined && (division > 0 || won + 1 >= orders.choice);

/** What the player can choose from for the next battle, none if there is no choice. */
export function orderChoice(rules: Factions, def: LadderDef, state: LadderState): readonly OrderDef[] {
  const all = ordersOf(rules, state.faction);
  return canChoose(def, state) && all.length > 1 ? all : [];
}

export function takeOrder(rules: Factions, def: LadderDef, state: LadderState, id: string): LadderState {
  if (!orderChoice(rules, def, state).some((order) => order.id === id))
    throw new Error(`No order "${id}" now`);
  return { ...state, order: id };
}

/** With which of its orders a faction comes that nobody has asked. Always the same for the same seed. */
export const drawnOrder = (rules: Factions, faction: FactionId, seed: number): string | undefined => {
  const all = ordersOf(rules, faction);
  return all.length > 1 ? createRng(seedRng(seed, `order ${faction}`)).pick(all).id : undefined;
};

/** Of the next enemies. After a defeat they come with the same one: whoever has seen it can prepare. */
export const foeOrder = (
  rules: Factions,
  def: LadderDef,
  state: LadderState,
  foe: FactionId,
): string | undefined =>
  canChoose(def, state)
    ? drawnOrder(
        rules,
        foe,
        createRng(seedRng(state.seed, `orders ${state.division ?? 0} ${state.won}`)).int(2 ** 32),
      )
    : undefined;
