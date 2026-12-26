// The next battle of a ladder: who the enemies are, how strong they come, and on what ground.
import type {
  BoardFeatureDef,
  ClosingDef,
  LadderChallengeDef,
  LadderDef,
  LadderLawDef,
  LadderStepDef,
  StrikesDef,
  WindDef,
} from "../story/types.ts";
import { drawBoard, turned } from "./battle/board.ts";
import { type Placement, startBattle, type Waves } from "./battle/state.ts";
import { challengeOf, type LadderState, shieldOf, stepOf, takeBack, usual } from "./ladder.ts";
import { doctrineOf, lawsOf, rolesOf } from "./ladderChance.ts";
import { armedUnit } from "./ladderGear.ts";
import { foeOrder, orderChoice, ordersIn } from "./ladderOrders.ts";
import { otherWay, usualFoe } from "./ladderWays.ts";
import { type FieldMap, readMap, readObstacles } from "./map.ts";
import { createRng, seedRng } from "./rng.ts";
import { type Rules, unitDef } from "./rules.ts";
import type { Controller, Difficulty, FactionId, GameState } from "./state.ts";
import { deploy } from "./world/deploy.ts";

/** On the way that the player has chosen. */
export function foeOf(def: LadderDef, state: LadderState): FactionId {
  const other = state.way ? otherWay(def, state) : null;
  return other?.foe ?? usualFoe(def, state);
}

/** Before each battle anew. What was staked at the one place comes back, because the other may not even have it. */
export function takeWay(def: LadderDef, state: LadderState, other: boolean): LadderState {
  const { way: _, ...usual } = takeBack(def, state);
  if (!other) return usual;
  if (!otherWay(def, usual)) throw new Error("There is no other way now");
  return { ...usual, way: true };
}

/** Who leads the enemies in the next battle, null in most of them. */
export function bossOf(def: LadderDef, state: LadderState): string | null {
  return (stepOf(def, state)?.boss && def.bosses?.[foeOf(def, state)]) || null;
}

/** The boss is the last one. */
export function foesOf(rules: Rules, def: LadderDef, state: LadderState): readonly string[] {
  const army = def.armies[foeOf(def, state)] ?? [];
  const foes = rolesOf(def, state, stepOf(def, state)?.foes ?? []).map(({ role, rank }) => {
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

/** What lies on the board of the next battle for whoever fetches it. Always the same for the same battle. */
export function treasureOf(
  { treasure, steps }: LadderDef,
  { division = 0, won, seed, fought }: LadderState,
): readonly BoardFeatureDef[] {
  if (!treasure || (division === 0 && (won + 1 < treasure.from || won >= steps.length))) return [];
  return createRng(seedRng(seed, `treasure ${fought}`)).int(100) < treasure.chance ? treasure.features : [];
}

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

/** Nothing but the ground. */
const PLAIN = {
  goal: undefined,
  strikes: undefined,
  rhythm: undefined,
  wind: undefined,
  reserves: undefined,
  captains: undefined,
};

/** `facing`: where the enemies stand. */
function groundOf(
  rules: Rules,
  place: string | undefined,
  { seed, fought }: Drawn,
  more: readonly BoardFeatureDef[] = [],
  { strikes: stones, wind: gusts }: { readonly strikes?: StrikesDef; readonly wind?: WindDef } = {},
) {
  const found = rules.boards?.find(({ id }) => id === place);
  if (found) {
    const strikes = found.strikes ?? stones;
    const wind = found.wind ?? gusts;
    const features = [...found.features, ...more];
    const def = { ...found, features, ...(strikes && { strikes }), ...(wind && { wind }) };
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

type Army = {
  readonly faction: FactionId;
  /** `shield`: with which it begins. */
  readonly squads: readonly { readonly id: string; readonly unit: string; readonly shield?: number }[];
  /** Missing = the first of the faction. */
  readonly order?: string | undefined;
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
    closing: ordinary,
    laws = [],
    treasure = [],
    planned = [],
    orders = 0,
    waves = null,
    ...drawn
  }: Drawn & {
    readonly place: string | undefined;
    readonly attacker: Army;
    readonly defender: Army;
    readonly controllers: Readonly<Record<FactionId, Controller>>;
    readonly difficulty: Difficulty;
    readonly closing: ClosingDef | undefined;
    readonly laws?: readonly LadderLawDef[];
    readonly treasure?: readonly BoardFeatureDef[];
    /** What the plan of the enemies puts on the board. */
    readonly planned?: readonly BoardFeatureDef[];
    readonly orders?: number;
    readonly waves?: Waves | null;
  },
): GameState {
  const more = [...laws.flatMap(({ features = [] }) => features), ...planned, ...treasure];
  const [stones] = laws.flatMap((law) => law.strikes ?? []);
  const [gusts] = laws.flatMap((law) => law.wind ?? []);
  const { facing, ...ground } = groundOf(rules, place, drawn, more, {
    ...(stones && { strikes: stones }),
    ...(gusts && { wind: gusts }),
  });
  const { board, obstacles } = ground;
  // The earliest counts
  const [closing] = [ordinary, ...laws.map((law) => law.closing)]
    .flatMap((one) => one ?? [])
    .toSorted((a, b) => a.from - b.from);
  const sum = (of: "shield" | "orders") => laws.reduce((all, law) => all + (law[of] ?? 0), 0);
  const most = (of: "wounds" | "silence") => Math.max(0, ...laws.map((law) => law[of] ?? 0));
  const [wounds, silence] = [most("wounds"), most("silence")];
  const free = new Map([...board].filter(([key]) => !Object.hasOwn(obstacles, key)));
  const stand = ({ faction, squads, order }: Army, put: (army: Fresh) => Placement[]) => {
    const fresh = squads.map(({ id, unit }) => {
      const { health } = unitDef(rules, unit);
      return { id, unit, health: health - Math.floor((health * wounds) / 100) };
    });
    const shields = new Map(squads.map(({ id, shield = 0 }) => [id, shield + sum("shield")]));
    const placed = put(fresh).map((squad) => {
      const shield = shields.get(squad.id) ?? 0;
      return { ...squad, ...(shield > 0 && { shield }), ...(silence > 0 && { silence }) };
    });
    return { faction, squads: placed, order };
  };
  const battle = startBattle(rules, {
    ...{ ...ground, closing, waves, orders: orders > 0 ? orders + sum("orders") : 0 },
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
  return battleOn(rules, {
    ...{ place: stepOf(def, state)?.map, seed: state.seed, fought: state.fought, closing: def.closing },
    laws: lawsOf(def, state),
    treasure: treasureOf(def, state),
    planned: doctrineOf(def, state)?.features ?? [],
    orders: ordersIn(def, state),
    attacker: {
      ...{
        faction: state.faction,
        order: orderChoice(rules, def, state).length > 0 ? state.order : undefined,
      },
      // Nobody can take a level away: it is there again in every battle
      squads: state.squads.map((squad) => ({
        id: squad.id,
        unit: armedUnit(state, squad),
        shield: shieldOf(def, squad.level ?? 0),
      })),
    },
    defender: {
      ...{ faction: foe, order: foeOrder(rules, def, state, foe) },
      squads: foesOf(rules, def, state).map((unit, index) => ({
        ...{ id: `d${index + 1}`, unit },
        shield: shieldOf(def, foeLevelOf(def, state)),
      })),
    },
    controllers: { [state.faction]: "human", [foe]: "ai" },
    difficulty: state.difficulty,
  });
}
