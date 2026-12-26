// The next battle of a ladder: who the enemies are, how strong they come, and on what ground.
import type { ClosingDef, LadderChallengeDef, LadderDef, LadderStepDef } from "../story/types.ts";
import { drawBoard, turned } from "./battle/board.ts";
import { type Placement, startBattle } from "./battle/state.ts";
import { challengeOf, type LadderState, shieldOf, stepOf, usual } from "./ladder.ts";
import { armedUnit } from "./ladderGear.ts";
import { type Rival, rivalShield, withRival } from "./ladderRival.ts";
import { type FieldMap, readMap, readObstacles } from "./map.ts";
import { createRng, seedRng } from "./rng.ts";
import { type Rules, unitDef } from "./rules.ts";
import type { Controller, Difficulty, FactionId, GameState } from "./state.ts";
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

/** Whom the player meets again in the next battle, null if nobody. `id`: of its squad. */
export function rivalOf(
  def: LadderDef,
  state: LadderState,
): { readonly rival: Rival; readonly id: string; readonly faction: FactionId } | null {
  const faction = foeOf(def, state);
  const rival = state.rivals?.[faction];
  const { at } = withRival(stepOf(def, state)?.foes ?? [], rival);
  return rival && at >= 0 ? { rival, id: `d${at + 1}`, faction } : null;
}

/** The boss is the last one. */
export function foesOf(rules: Rules, def: LadderDef, state: LadderState): readonly string[] {
  const army = def.armies[foeOf(def, state)] ?? [];
  const foes = withRival(stepOf(def, state)?.foes ?? [], rivalOf(def, state)?.rival).foes.map(
    ({ role, rank }) => {
      return { rank, unit: unitOf(rules, army[role], rank) };
    },
  );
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

/** Units of a faction by role and rank, with its leader as the last one if wanted. */
export function ledArmy(
  rules: Rules,
  def: LadderDef,
  faction: FactionId,
  squads: LadderStepDef["foes"],
  led: boolean,
): readonly string[] {
  const army = def.armies[faction] ?? [];
  const boss = led ? def.bosses?.[faction] : undefined;
  return [...squads.map(({ role, rank }) => unitOf(rules, army[role], rank)), ...(boss ? [boss] : [])];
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

type Drawn = Pick<LadderState, "seed" | "fought">;

/** `facing`: where the enemies stand. */
function groundOf(rules: Rules, place: string | undefined, { seed, fought }: Drawn) {
  const def = rules.boards?.find(({ id }) => id === place);
  if (def) {
    // After a defeat another one, but whoever leaves a battle halfway finds the same again
    const drawn = drawBoard(rules, def, createRng(seedRng(seed, `ground ${fought}`)).int(2 ** 32));
    // As if they came from the left as well, then turned: so equal armies stand equally
    const facing = (free: FieldMap, army: Fresh): Placement[] =>
      deploy(rules, free, "attacker", army).map((one) => ({ ...one, hex: turned(def, one.hex) }));
    return { goal: undefined, ...drawn, facing };
  }
  const map = rules.maps.find(({ id }) => id === place);
  if (!map) throw new Error(`Unknown map "${place}"`);
  const facing = (free: FieldMap, army: Fresh) => deploy(rules, free, "defender", army);
  return { board: readMap(map), obstacles: readObstacles(map), goal: undefined, facing };
}

type Army = {
  readonly faction: FactionId;
  /** `shield`: with which it begins. */
  readonly squads: readonly { readonly id: string; readonly unit: string; readonly shield?: number }[];
};

/** Two armies on a map or a board, everybody in full health. */
export function battleOn(
  rules: Rules,
  {
    place,
    attacker,
    defender,
    controllers,
    difficulty,
    closing,
    ...drawn
  }: Drawn & {
    readonly place: string | undefined;
    readonly attacker: Army;
    readonly defender: Army;
    readonly controllers: Readonly<Record<FactionId, Controller>>;
    readonly difficulty: Difficulty;
    readonly closing: ClosingDef | undefined;
  },
): GameState {
  const { board, obstacles, goal, facing } = groundOf(rules, place, drawn);
  const free = new Map([...board].filter(([key]) => !Object.hasOwn(obstacles, key)));
  const stand = ({ faction, squads }: Army, put: (army: Fresh) => Placement[]) => {
    const fresh = squads.map(({ id, unit }) => ({ id, unit, health: unitDef(rules, unit).health }));
    const shields = new Map(squads.map(({ id, shield = 0 }) => [id, shield]));
    const placed = put(fresh).map((squad) => {
      const shield = shields.get(squad.id) ?? 0;
      return shield > 0 ? { ...squad, shield } : squad;
    });
    return { faction, squads: placed };
  };
  const battle = startBattle(rules, {
    ...{ board, obstacles, goal, closing },
    sides: {
      attacker: stand(attacker, (army) => deploy(rules, free, "attacker", army)),
      defender: stand(defender, (army) => facing(free, army)),
    },
  });
  const seed = createRng(seedRng(drawn.seed, `battle ${drawn.fought}`)).int(2 ** 32);
  return {
    story: rules.id,
    controllers,
    difficulty: { battle: difficulty, world: "normal" },
    random: seedRng(seed, "game"),
    world: null,
    battle,
  };
}

export function ladderBattle(rules: Rules, def: LadderDef, state: LadderState): GameState {
  const foe = foeOf(def, state);
  const again = rivalOf(def, state);
  return battleOn(rules, {
    ...{ place: stepOf(def, state)?.map, seed: state.seed, fought: state.fought, closing: def.closing },
    attacker: {
      faction: state.faction,
      // Nobody can take a level away: it is there again in every battle
      squads: state.squads.map((squad) => ({
        id: squad.id,
        unit: armedUnit(state, squad),
        shield: shieldOf(def, squad.level ?? 0),
      })),
    },
    defender: {
      faction: foe,
      squads: foesOf(rules, def, state).map((unit, index) => {
        const id = `d${index + 1}`;
        const more = again?.id === id ? rivalShield(def, again.rival) : 0;
        return { id, unit, shield: shieldOf(def, foeLevelOf(def, state)) + more };
      }),
    },
    controllers: { [state.faction]: "human", [foe]: "ai" },
    difficulty: state.difficulty,
  });
}
