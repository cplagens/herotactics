// What chance makes of the next battle of a ladder, so that no two games go the same way (GAME_DESIGN §6): how the enemies fight,
// and a law that holds only this once. Worked out from the seed: whoever loses meets the same again and can prepare.
import type { LadderDef, LadderDoctrineDef, LadderLawDef, LadderStepDef } from "../story/types.ts";
import type { LadderState } from "./ladder.ts";
import { usualStep } from "./ladderWays.ts";
import { createRng, seedRng } from "./rng.ts";

type Place = Pick<LadderState, "seed" | "won" | "division" | "way">;

/** The same for each way to a battle, however often it is fought. */
const rngFor = ({ seed, won, division = 0, way }: Place, what: string) =>
  createRng(seedRng(seed, `${what} ${division} ${won}${way ? " other" : ""}`));

/** In the series itself only from battle `from` on, and never where a leader is waiting: that is special enough. */
function isOpen(def: LadderDef, state: Place, from: number): boolean {
  const step = usualStep(def, state);
  return step !== undefined && !step.boss && ((state.division ?? 0) > 0 || state.won + 1 >= from);
}

/** What holds in all battles of this division, null before the first one. All of them come before one comes again. */
export function lawOf(
  { laws = [] }: LadderDef,
  { seed, division = 0 }: Pick<Place, "seed" | "division">,
): LadderLawDef | null {
  if (division === 0 || laws.length === 0) return null;
  return createRng(seedRng(seed, "laws")).shuffled(laws)[(division - 1) % laws.length] ?? null;
}

/** What holds only in the next battle, null in most of them. Never the law that holds anyway. */
export function twistOf(def: LadderDef, state: Place): LadderLawDef | null {
  const { twists, laws = [] } = def;
  if (!twists || !isOpen(def, state, twists.from)) return null;
  const rng = rngFor(state, "twist");
  if (rng.int(100) >= twists.chance) return null;
  const others = laws.filter((law) => law !== lawOf(def, state));
  return others.length > 0 ? rng.pick(others) : null;
}

/** Everything that holds in the next battle. */
export const lawsOf = (def: LadderDef, state: Place): readonly LadderLawDef[] =>
  [lawOf(def, state), twistOf(def, state)].flatMap((law) => law ?? []);

/** How the enemies of the next battle fight, null if they come as the step says. */
export function doctrineOf(def: LadderDef, state: Place): LadderDoctrineDef | null {
  const { doctrines } = def;
  if (!doctrines || !isOpen(def, state, doctrines.from)) return null;
  const rng = rngFor(state, "doctrine");
  return rng.int(100) < doctrines.chance ? rng.pick(doctrines.kinds) : null;
}

/** As many as the step says and of the same ranks, but of other roles. The highest ranks go to what comes first. */
export function rolesOf(def: LadderDef, state: Place, foes: LadderStepDef["foes"]): LadderStepDef["foes"] {
  const roles = doctrineOf(def, state)?.roles;
  if (!roles) return foes;
  return foes.map(({ rank, role }, index) => ({ rank, role: roles[index % roles.length] ?? role }));
}
