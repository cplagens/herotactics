// The place of a battle of a ladder: drawn anew if it is a board, always the same if it is a map.
import type { BoardFeatureDef, LadderLawDef } from "../story/types.ts";
import { drawBoard, turned } from "./battle/board.ts";
import type { Placement } from "./battle/state.ts";
import type { LadderState } from "./ladder.ts";
import { type FieldMap, readMap, readObstacles } from "./map.ts";
import { createRng, seedRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { deploy } from "./world/deploy.ts";

export type Fresh = Parameters<typeof deploy>[3];

/** What decides how a place looks. */
export type Drawn = Pick<LadderState, "seed" | "fought">;

/** What a law adds to a place that has nothing of the kind. */
type Weather = Pick<LadderLawDef, "strikes" | "wind" | "mist" | "reserves" | "rhythm" | "captains">;

/** Nothing but the ground. */
const PLAIN = {
  goal: undefined,
  strikes: undefined,
  rhythm: undefined,
  wind: undefined,
  mist: undefined,
  reserves: undefined,
  captains: undefined,
};

/** `facing`: where the enemies stand. */
export function groundOf(
  rules: Rules,
  place: string | undefined,
  { seed, fought }: Drawn,
  more: readonly BoardFeatureDef[] = [],
  { strikes: stones, wind: gusts, mist: fog, reserves: riders, rhythm: beat, captains: chiefs }: Weather = {},
) {
  const found = rules.boards?.find(({ id }) => id === place);
  if (found) {
    const strikes = found.strikes ?? stones;
    const wind = found.wind ?? gusts;
    const mist = found.mist ?? fog;
    const features = [...found.features, ...more];
    const rhythm = found.rhythm ?? beat;
    // One way to win besides the usual one is enough. And the captain could be among those who come later
    const captains = found.captains ?? (found.circle || found.reserves ? undefined : chiefs);
    const reserves = found.reserves ?? (captains ? undefined : riders);
    const def = {
      ...{ ...found, features },
      ...(strikes && { strikes }),
      ...(wind && { wind }),
      ...(mist && { mist }),
      ...(rhythm && { rhythm }),
      ...(captains && { captains }),
      ...(reserves && { reserves }),
    };
    // After a defeat another one, but whoever leaves a battle halfway finds the same again
    const drawn = drawBoard(rules, def, createRng(seedRng(seed, `ground ${fought}`)).int(2 ** 32));
    // As if they came from the left as well, then turned: so equal armies stand equally
    const facing = (free: FieldMap, army: Fresh): Placement[] =>
      deploy(rules, free, "attacker", army).map((one) => ({ ...one, hex: turned(def, one.hex) }));
    return { ...PLAIN, ...drawn, facing };
  }
  const map = rules.maps.find(({ id }) => id === place);
  if (!map) throw new Error(`Unknown map "${place}"`);
  const facing = (free: FieldMap, army: Fresh) => deploy(rules, free, "defender", army);
  return {
    board: readMap(map),
    obstacles: readObstacles(map),
    ...PLAIN,
    facing,
  };
}
