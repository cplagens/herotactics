// The next battle of a ladder: who the enemies are, how strong they come, and on what ground.
import type { LadderChallengeDef, LadderDef } from "../story/types.ts";
import { drawBoard, turned } from "./battle/board.ts";
import { type Placement, startBattle } from "./battle/state.ts";
import { challengeOf, type LadderState, shieldOf, stepOf, usual } from "./ladder.ts";
import { armedUnit } from "./ladderGear.ts";
import { type FieldMap, readMap, readObstacles } from "./map.ts";
import { createRng, seedRng } from "./rng.ts";
import { type Rules, unitDef } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";
import { deploy } from "./world/deploy.ts";

/** All others in turn, in an order that differs from game to game. */
export function foeOf(def: LadderDef, { faction, seed, won, division }: LadderState): FactionId {
  const others = Object.keys(def.armies).filter((id) => id !== faction);
  const order = createRng(seedRng(seed, division ? `foes ${division}` : "foes")).shuffled(others);
  const foe = order[won % order.length];
  if (!foe) throw new Error("A ladder needs two armies");
  return foe;
}

/** Who leads the enemies in the next battle, null in most of them. */
export function bossOf(def: LadderDef, state: LadderState): string | null {
  return (stepOf(def, state)?.boss && def.bosses?.[foeOf(def, state)]) || null;
}

/** The boss is the last one. */
export function foesOf(rules: Rules, def: LadderDef, state: LadderState): readonly string[] {
  const army = def.armies[foeOf(def, state)] ?? [];
  const foes = (stepOf(def, state)?.foes ?? []).map(({ role, rank }) => {
    return { rank, unit: unitOf(rules, army[role], rank) };
  });
  let raised = raisedBy(def, state);
  // The lowest first: they have somewhere to go
  for (const foe of foes.toSorted((a, b) => a.rank - b.rank)) {
    const [next] = unitDef(rules, foe.unit).evolves?.to ?? [];
    if (raised <= 0 || !next) continue;
    foe.unit = next;
    raised--;
  }
  const boss = bossOf(def, state);
  return [...foes.map(({ unit }) => unit), ...(boss ? [boss] : [])];
}

/** What a unit becomes at a rank. */
function unitOf(rules: Rules, first: string | undefined, rank: number): string {
  if (first === undefined) throw new Error("An army lacks a role");
  let unit = first;
  for (let now = 1; now < rank; now++) {
    const [next] = unitDef(rules, unit).evolves?.to ?? [];
    if (!next) throw new Error(`"${first}" has no rank ${rank}`);
    unit = next;
  }
  return unit;
}

/** In percent: what the player has asked for, and with each division after the first one more. */
function raisedBy(def: LadderDef, state: LadderState): number {
  const { raised } = challengeOf(def, state.challenge);
  const more = (def.division?.raised ?? 0) * Math.max(0, (state.division ?? 0) - 1);
  return Math.floor(((stepOf(def, state)?.foes.length ?? 0) * (raised + more)) / 100);
}

/** The enemies have levels as well, but nobody stops them from getting more. */
export const foeLevelOf = (def: LadderDef, { division = 0 }: Pick<LadderState, "division">): number =>
  division * (def.division?.level ?? 0);

/** What can be chosen for the next battle: the usual one, and those that change it as much as they promise. */
export function challengesOf(
  rules: Rules,
  def: LadderDef,
  state: LadderState,
): readonly LadderChallengeDef[] {
  const inIt = (id: string) => {
    const wish = { ...state, challenge: id };
    return { foes: foesOf(rules, def, wish), raised: raisedBy(def, wish) };
  };
  const normal = inIt(usual(def).id);
  return def.challenges.filter((one) => {
    if (one === usual(def)) return true;
    const { foes, raised } = inIt(one.id);
    // Whoever is on the highest rank already cannot come a rank higher
    const changed = foes.filter((unit, index) => unit !== normal.foes[index]).length;
    return changed > 0 && changed === raised - normal.raised;
  });
}

export function challenge(rules: Rules, def: LadderDef, state: LadderState, id: string): LadderState {
  if (!challengesOf(rules, def, state).some((one) => one.id === id))
    throw new Error(`No challenge "${id}" now`);
  return { ...state, challenge: id };
}

type Fresh = Parameters<typeof deploy>[3];

/** `facing`: where the enemies stand. */
function groundOf(rules: Rules, place: string | undefined, { seed, fought }: LadderState) {
  const def = rules.boards?.find(({ id }) => id === place);
  if (def) {
    // After a defeat another one, but whoever leaves a battle halfway finds the same again
    const drawn = drawBoard(rules, def, createRng(seedRng(seed, `ground ${fought}`)).int(2 ** 32));
    // As if they came from the left as well, then turned: so equal armies stand equally
    const facing = (free: FieldMap, army: Fresh): Placement[] =>
      deploy(rules, free, "attacker", army).map((one) => ({ ...one, hex: turned(def, one.hex) }));
    return { ...drawn, facing };
  }
  const map = rules.maps.find(({ id }) => id === place);
  if (!map) throw new Error(`Unknown map "${place}"`);
  const facing = (free: FieldMap, army: Fresh) => deploy(rules, free, "defender", army);
  return { board: readMap(map), obstacles: readObstacles(map), facing };
}

export function ladderBattle(rules: Rules, def: LadderDef, state: LadderState): GameState {
  const step = stepOf(def, state);
  const { board, obstacles, facing } = groundOf(rules, step?.map, state);
  const free = new Map([...board].filter(([key]) => !Object.hasOwn(obstacles, key)));
  const foe = foeOf(def, state);
  const fresh = (units: readonly { readonly id: string; readonly unit: string }[]) =>
    units.map(({ id, unit }) => ({ id, unit, health: unitDef(rules, unit).health }));
  const foes = foesOf(rules, def, state).map((unit, index) => ({ id: `d${index + 1}`, unit }));
  const army = state.squads.map(({ id, ...squad }) => ({ id, unit: armedUnit(state, { id, ...squad }) }));
  const levels = new Map(state.squads.map(({ id, level = 0 }) => [id, level]));
  // Nobody can take a level away: it is there again in every battle
  const armed = (squads: readonly Placement[]) =>
    squads.map((squad) => {
      const shield = shieldOf(def, levels.get(squad.id) ?? foeLevelOf(def, state));
      return shield > 0 ? { ...squad, shield } : squad;
    });
  const battle = startBattle(rules, {
    board,
    obstacles,
    sides: {
      attacker: {
        faction: state.faction,
        squads: armed(deploy(rules, free, "attacker", fresh(army))),
      },
      defender: { faction: foe, squads: armed(facing(free, fresh(foes))) },
    },
  });
  const seed = createRng(seedRng(state.seed, `battle ${state.fought}`)).int(2 ** 32);
  return {
    story: rules.id,
    controllers: { [state.faction]: "human", [foe]: "ai" },
    difficulty: { battle: state.difficulty, world: "normal" },
    random: seedRng(seed, "game"),
    world: null,
    battle,
  };
}
