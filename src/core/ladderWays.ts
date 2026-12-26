// Where the next battle of a ladder takes place (GAME_DESIGN §6). Drawn for each game and each division, so that no two are the
// same. Then two ways to it: as many enemies on both and the same reward, but at another place and against another faction.
// Whoever is stuck at one can try the other.
import type { LadderDef, LadderStepDef } from "../story/types.ts";
import type { LadderState } from "./ladder.ts";
import { createRng, seedRng } from "./rng.ts";
import type { FactionId } from "./state.ts";

type Place = Pick<LadderState, "faction" | "seed" | "won" | "division">;
export type Way = { readonly map: string; readonly foe: FactionId };

/** The battles of the series, or of a division. */
export const stepsOf = (def: LadderDef, { division = 0 }: Pick<LadderState, "division">) =>
  division > 0 ? (def.division?.steps ?? []) : def.steps;

/** The next battle at the place that was drawn for it. All of them are drawn in turn, so that none comes twice while there are others. */
export function usualStep(
  def: LadderDef,
  { seed, won, division = 0 }: Pick<Place, "seed" | "won" | "division">,
): LadderStepDef | undefined {
  const steps = stepsOf(def, { division });
  const wanted = steps[won];
  if (!wanted?.others) return wanted;
  const taken = new Set(steps.filter(({ others }) => !others).map(({ map }) => map));
  let map = wanted.map;
  for (const [index, step] of steps.slice(0, won + 1).entries()) {
    if (!step.others) continue;
    const places = createRng(seedRng(seed, `place ${division} ${index}`)).shuffled([
      step.map,
      ...step.others,
    ]);
    map = places.find((one) => !taken.has(one)) ?? step.map;
    taken.add(map);
  }
  return { ...wanted, map };
}

/** All others in turn, in an order that differs from game to game. */
export function usualFoe(def: LadderDef, { faction, seed, won, division }: Place): FactionId {
  const others = Object.keys(def.armies).filter((id) => id !== faction);
  const order = createRng(seedRng(seed, division ? `foes ${division}` : "foes")).shuffled(others);
  const foe = order[won % order.length];
  if (!foe) throw new Error("A ladder needs two armies");
  return foe;
}

/** The other way to the next battle, the same however often it is fought. Null: there is only the usual one. */
export function otherWay(def: LadderDef, state: Place): Way | null {
  const step = usualStep(def, state);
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
