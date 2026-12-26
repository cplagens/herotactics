// Two ways to the next battle of a ladder (GAME_DESIGN §6): as many enemies on both and the same reward, but at another place
// and against another faction. Whoever is stuck at one can try the other.
import type { LadderDef, LadderStepDef } from "../story/types.ts";
import type { LadderState } from "./ladder.ts";
import { createRng, seedRng } from "./rng.ts";
import type { FactionId } from "./state.ts";

type Place = Pick<LadderState, "faction" | "seed" | "won" | "division">;
export type Way = { readonly map: string; readonly foe: FactionId };

/** All others in turn, in an order that differs from game to game. */
export function usualFoe(def: LadderDef, { faction, seed, won, division }: Place): FactionId {
  const others = Object.keys(def.armies).filter((id) => id !== faction);
  const order = createRng(seedRng(seed, division ? `foes ${division}` : "foes")).shuffled(others);
  const foe = order[won % order.length];
  if (!foe) throw new Error("A ladder needs two armies");
  return foe;
}

/** The other way to this step, the same however often it is fought. Null: there is only the usual one. */
export function otherWay(def: LadderDef, state: Place, step: LadderStepDef | undefined): Way | null {
  const { ways, armies } = def;
  const { seed, won, division = 0, faction } = state;
  if (!ways || !step || step.boss || (division === 0 && won + 1 < ways.from)) return null;
  const rng = createRng(seedRng(seed, `way ${division} ${won}`));
  const [map] = rng.shuffled(ways.maps.filter((one) => one !== step.map));
  if (map === undefined) return null;
  const usual = usualFoe(def, state);
  const [foe = usual] = rng.shuffled(Object.keys(armies).filter((id) => id !== faction && id !== usual));
  return { map, foe };
}
