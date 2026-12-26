// Badges (GAME_DESIGN §6): goals for a battle of a ladder that show what is possible. They bring nothing but themselves, so
// nobody has to have them.
import type { BadgeDef, LadderDef } from "../story/types.ts";
import type { BattleState, Side, SquadId } from "./battle/state.ts";
import type { BattleEvent } from "./commands.ts";
import type { LadderReport, LadderState } from "./ladder.ts";
import type { Feat } from "./ladderDeeds.ts";

/** Everything about a battle that a goal can ask for, from the side of the player. */
export type Achieved = {
  readonly won: boolean;
  readonly rounds: number;
  /** Squads at the beginning. */
  readonly own: number;
  readonly foes: number;
  readonly lost: number;
  /** Enemies shoved into a chasm. */
  readonly chasm: number;
  /** Most enemies hit by what went off in a single turn. */
  readonly blast: number;
  /** Most enemies hurt by a single lever. */
  readonly lever: number;
  /** Enemies routed by the ground. */
  readonly ground: number;
  /** Most enemies routed by a single squad. */
  readonly routed: number;
  readonly leaders: number;
  /** The victory came from a circle. */
  readonly circle: boolean;
  readonly rival: boolean;
  /** The part of the ladder that is won with this battle: 0 = the series, then the divisions. Null: none. */
  readonly finished: number | null;
};

const PLAYER: Side = "attacker";

/** `start`: as the battle began, `end`: as it was decided, `before`: the ladder at that time. */
export function achievedIn(
  start: BattleState,
  end: BattleState,
  events: readonly BattleEvent[],
  feats: ReadonlyMap<SquadId, Feat>,
  { report, before, steps }: { report: LadderReport; before: LadderState; steps: number },
): Achieved {
  const sides = new Map(start.squads.map(({ id, side }) => [id, side]));
  const isFoe = (id: SquadId) => sides.get(id) !== PLAYER;
  const own = end.squads.filter(({ side }) => side === PLAYER);
  const mine = own.flatMap(({ id }) => feats.get(id) ?? []);
  const won = end.winner === PLAYER;
  let acting = start.active;
  let [chasm, blast, lever, ground] = [0, 0, 0, 0];
  /** What the player has set off in this turn, and whom it has hit. */
  let cause: "blast" | "lever" | null = null;
  let hit = new Set<SquadId>();
  /** Who was hurt by the ground last. */
  let burnt: SquadId | null = null;
  for (const event of events) {
    switch (event.type) {
      case "turnStarted":
        acting = event.squad;
        cause = null;
        hit = new Set();
        break;
      case "squadFell":
        if (event.deep && isFoe(event.squad) && !isFoe(acting)) chasm++;
        break;
      case "obstacleBurst":
        if (!isFoe(acting)) cause = "blast";
        break;
      case "leverPulled":
        if (!isFoe(acting)) cause = "lever";
        break;
      case "squadHit":
        if (cause === "blast" && isFoe(event.target)) blast = Math.max(blast, hit.add(event.target).size);
        break;
      case "squadHarmed":
        burnt = event.squad;
        if (cause === "lever" && isFoe(event.squad)) lever = Math.max(lever, hit.add(event.squad).size);
        break;
      case "squadRouted":
        if (burnt === event.squad && isFoe(event.squad)) ground++;
        break;
    }
    // The rout comes right after what has caused it
    if (event.type !== "squadHarmed") burnt = null;
  }
  return {
    ...{ won, chasm, blast, lever, ground },
    rounds: end.round,
    own: own.length,
    foes: end.squads.length - own.length,
    lost: own.filter(({ health }) => health === 0).length,
    routed: Math.max(0, ...mine.map(({ routed }) => routed)),
    leaders: mine.reduce((sum, { leaders }) => sum + leaders, 0),
    circle: won && end.goal !== null && end.goal.points[PLAYER] >= end.goal.needed,
    rival: report.rival?.kind === "beaten",
    finished: won && before.won + 1 === steps ? (before.division ?? 0) : null,
  };
}

/** Whether a battle fulfils a goal. */
export function fulfils({ goal }: BadgeDef, done: Achieved): boolean {
  switch (goal.of) {
    case "chasm":
    case "blast":
    case "lever":
    case "ground":
    case "routed":
      return done[goal.of] >= goal.count;
    case "leader":
      return done.leaders > 0;
    case "rival":
    case "circle":
      return done[goal.of];
    case "unhurt":
      return done.won && done.lost === 0 && done.foes >= goal.foes;
    case "fast":
      return done.won && done.rounds <= goal.rounds && done.foes >= goal.foes;
    case "outnumbered":
      return done.won && done.foes - done.own >= goal.by;
    case "finish":
      return done.finished !== null && done.finished >= goal.division;
  }
}

/** Day by id of the badge. */
export type Badges = Readonly<Record<string, number>>;

/** What a battle adds: only what was not there before. */
export const newBadges = ({ badges = [] }: LadderDef, has: Badges, done: Achieved): readonly BadgeDef[] =>
  badges.filter((badge) => !Object.hasOwn(has, badge.id) && fulfils(badge, done));

/** From a setting of the device: whatever does not fit is left out. */
export function readBadges({ badges = [] }: LadderDef, stored: unknown): Badges {
  if (typeof stored !== "object" || stored === null) return {};
  const days = stored as Record<string, unknown>;
  return Object.fromEntries(
    badges.flatMap(({ id }): [string, number][] => {
      const day = Object.hasOwn(days, id) ? days[id] : null;
      return Number.isSafeInteger(day) && Number(day) >= 0 ? [[id, Number(day)]] : [];
    }),
  );
}
