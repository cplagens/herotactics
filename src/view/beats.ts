// Turns the events of a battle into beats: short scenes one after another, each with a picture for every moment.
// Works out no rules: events carry the results, and the next state of the game has the last word (see director.ts).
import {
  type BattleState,
  changeSquad,
  findSquad,
  isStanding,
  type Side,
  type Squad,
  type SquadId,
} from "../core/battle/state.ts";
import type { BattleEvent } from "../core/commands.ts";
import { distance, type Hex, hexKey, sameHex } from "../core/hex.ts";
import type { ClipName } from "../story/figure.ts";
import { type Spot, spotOf } from "./hexLayout.ts";

export type Beat = {
  readonly events: readonly BattleEvent[];
  readonly before: BattleState;
  readonly after: BattleState;
  /** Milliseconds at normal speed. 0: nothing to see, only something to tell. */
  readonly duration: number;
  readonly labels: readonly Label[];
};

export type Label = { readonly hex: Hex; readonly text: string };

/** What a figure does. `time`: from 0 to 1, for "move" one for each hex. */
export type Act = {
  readonly clip: ClipName;
  readonly time: number;
  /** Looks there instead of at the nearest enemy. */
  readonly towards: Spot | null;
};

/** One moment of a beat. */
export type Frame = {
  /** The beat it belongs to, and from 0 to 1 how much of it is over. */
  readonly beat: Beat;
  readonly time: number;
  readonly battle: BattleState;
  /** Squads that are not at rest: where they are now, and how visible. */
  readonly squads: ReadonlyMap<SquadId, { readonly at: Spot; readonly alpha: number }>;
  /** Whoever is not in here just stands there. */
  readonly acts: ReadonlyMap<SquadId, Act>;
  /** Something on its way to a target. */
  readonly shot: Spot | null;
  readonly area: readonly Hex[];
  /** An obstacle on its way. `part`: from 0 to 1, how much of it is over. */
  readonly rolling: {
    readonly obstacle: string;
    readonly from: Hex;
    readonly at: Spot;
    readonly towards: Spot;
    readonly steps: number;
    readonly part: number;
  } | null;
  /** Middles of blasts, and from 0 to 1 how far they are. */
  readonly bursts: readonly { readonly at: Spot; readonly part: number }[];
  readonly labels: readonly Label[];
  /** From 0 to 1 while the labels rise. */
  readonly rise: number;
  /** Who is just giving up, and from 0 to 1 how far the white flag is up. */
  readonly flag: { readonly side: Side; readonly part: number } | null;
};

/** When a blow lands: only then health and terrain change. */
export const IMPACT = 0.35;
const FADE_FROM = 0.8;
const DEED = 600;
/** Fire and smoke need their time. */
const BLAST = 1000;
const PER_STEP = 220;
const PER_ROLL = 170;
/** Of the time an obstacle takes to roll into a chasm. */
export const FALLS_FROM = 0.5;
/** Time to fall over. */
const ROUTED = 600;
/** Longer than any blow: a battle ends with it, and nobody should miss why. */
const SURRENDER = 1600;
const FLAG_UP = 0.3;

export function beatsOf(start: BattleState, events: readonly BattleEvent[]): Beat[] {
  const beats: Beat[] = [];
  let before = start;
  for (let index = 0; index < events.length; ) {
    const lead = events[index] as BattleEvent;
    let end = index + 1;
    // Whoever is routed leaves in the same beat, and a blast hits everyone at once
    while (belongsTo(lead, events[end])) end++;
    const own = events.slice(index, end);
    const after = own.reduce(afterEvent, before);
    const routs = own.some(({ type }) => type === "squadRouted");
    const duration = durationOf(lead) + (routs ? ROUTED : 0);
    beats.push({ events: own, before, after, duration, labels: labelsOf(after, own) });
    before = after;
    index = end;
  }
  return beats;
}

function belongsTo(lead: BattleEvent, next: BattleEvent | undefined): boolean {
  if (next?.type === "squadRouted") return true;
  if (lead.type !== "areaStruck" && lead.type !== "obstacleBurst") return false;
  return next?.type === "squadHit" || next?.type === "obstacleBurst" || next?.type === "obstacleBroken";
}

function durationOf(event: BattleEvent): number {
  switch (event.type) {
    case "squadMoved":
      return PER_STEP * Math.max(1, event.path.length - 1);
    case "squadShoved":
      return Math.max(DEED, PER_STEP * (event.path.length - 1));
    case "obstacleRolled":
      return PER_ROLL * (event.path.length - 1) + (event.lost ? DEED : 0);
    case "areaStruck":
    case "obstacleBurst":
      return BLAST;
    case "sideRetreated":
      return SURRENDER;
    case "roundStarted":
    case "barriersFell":
    case "turnStarted":
    case "battleEnded":
    case "squadRouted":
    case "squadWaited":
    case "squadDefended":
      return 0;
    default:
      return DEED;
  }
}

/** What the board shows after the event. Leaves out what cannot be seen, such as who has already countered. */
export function afterEvent(battle: BattleState, event: BattleEvent): BattleState {
  switch (event.type) {
    case "squadMoved":
      return changeSquad(battle, event.squad, { hex: event.path.at(-1) as Hex });
    case "squadShoved":
      return changeSquad(battle, event.target, { hex: event.path.at(-1) as Hex });
    case "squadHit":
      return lose(battle, event.target, event);
    case "squadFell":
      return lose(battle, event.squad, event);
    case "poisonHurt": {
      const poison = findSquad(battle, event.squad)?.poison;
      return changeSquad(battle, event.squad, {
        health: event.health,
        poison: poison && poison.turns > 1 ? { ...poison, turns: poison.turns - 1 } : null,
      });
    }
    case "squadHealed":
      return changeSquad(battle, event.target, { health: event.health });
    case "squadShielded":
      return changeSquad(battle, event.target, { shield: event.shield });
    case "squadPoisoned":
      return changeSquad(battle, event.target, { poison: { damage: event.damage, turns: event.turns } });
    case "spellCast":
      return changeSquad(battle, event.squad, { power: event.power });
    case "terrainChanged": {
      const key = hexKey(event.hex);
      const field = battle.board[key];
      if (!field) return battle;
      return { ...battle, board: { ...battle.board, [key]: { ...field, terrain: event.to } } };
    }
    case "barrierRaised": {
      const { side, until } = event;
      const raised = event.hexes.map((hex) => [hexKey(hex), { side, until }]);
      return { ...battle, barriers: { ...battle.barriers, ...Object.fromEntries(raised) } };
    }
    case "barriersFell": {
      const gone = new Set<string>(event.hexes.map(hexKey));
      const left = Object.entries(battle.barriers).filter(([key]) => !gone.has(key));
      return { ...battle, barriers: Object.fromEntries(left) };
    }
    case "roundStarted":
      return { ...battle, round: event.round };
    case "turnStarted": {
      const now = { ...battle, active: event.squad };
      return findSquad(battle, event.squad)?.defending
        ? changeSquad(now, event.squad, { defending: false })
        : now;
    }
    case "squadDefended":
      return changeSquad(battle, event.squad, { defending: true });
    case "sideRetreated":
      return changeSquad(battle, event.squad, { health: event.health });
    case "battleEnded":
      return { ...battle, winner: event.winner };
    case "obstacleRolled": {
      const { [hexKey(event.path[0] as Hex)]: _, ...others } = battle.obstacles;
      const goal = hexKey(event.path.at(-1) as Hex);
      return { ...battle, obstacles: event.lost ? others : { ...others, [goal]: event.obstacle } };
    }
    case "obstacleBurst":
    case "obstacleBroken": {
      const { [hexKey(event.hex)]: _, ...others } = battle.obstacles;
      return { ...battle, obstacles: others };
    }
    case "areaStruck":
    case "squadRouted":
    case "squadWaited":
      return battle;
  }
}

function lose(
  battle: BattleState,
  id: SquadId,
  { health, absorbed }: { readonly health: number; readonly absorbed: number },
): BattleState {
  return changeSquad(battle, id, { health, shield: (findSquad(battle, id)?.shield ?? 0) - absorbed });
}

function labelsOf(battle: BattleState, events: readonly BattleEvent[]): Label[] {
  const label = (id: SquadId, text: string) => {
    const squad = findSquad(battle, id);
    return squad ? [{ hex: squad.hex, text }] : [];
  };
  return events.flatMap((event) => {
    if (event.type === "squadHit") return label(event.target, `−${event.damage}`);
    if (event.type === "squadFell" || event.type === "poisonHurt" || event.type === "sideRetreated") {
      return label(event.squad, `−${event.damage}`);
    }
    return event.type === "squadHealed" ? label(event.target, `+${event.amount}`) : [];
  });
}

/** The picture at `time`, from 0 to 1. */
export function frameOf(beat: Beat, time: number): Frame {
  const { before, after, events, labels } = beat;
  const landed = time >= IMPACT;
  const squads = new Map<SquadId, { at: Spot; alpha: number }>();
  const placeOf = (hex: Hex) => spotOf(hex, before.board[hexKey(hex)]?.height ?? 0);
  const centreOf = (id: SquadId) => placeOf(hexOf(before, id));
  const acts = new Map<SquadId, Act>();
  let shot: Spot | null = null;
  const area: Hex[] = [];
  let flag: Frame["flag"] = null;
  let rolling: Frame["rolling"] = null;
  const bursts: { at: Spot; part: number }[] = [];

  /** From the blow to the end of the beat. */
  const since = Math.max(0, (time - IMPACT) / (1 - IMPACT));
  const suffer = (id: SquadId) => {
    if (landed) acts.set(id, { clip: "hurt", time: since, towards: null });
  };
  /** Looks at what it is doing something to, unless that is one of its own. */
  const cast = (id: SquadId, goal: Hex) => {
    const own = findSquad(before, id);
    const foe = before.squads.some(
      ({ side, hex, health }) => health > 0 && side !== own?.side && sameHex(hex, goal),
    );
    acts.set(id, { clip: "cast", time, towards: foe ? placeOf(goal) : null });
  };

  /** Next to each other they lunge, from afar something flies. */
  const reach = (id: SquadId, goal: Hex) => {
    const from = findSquad(before, id);
    if (!from) return;
    const [start, end] = [placeOf(from.hex), placeOf(goal)];
    const far = distance(from.hex, goal) > 1;
    acts.set(id, { clip: far ? "shoot" : "strike", time, towards: end });
    if (far) {
      if (!landed) shot = between(start, end, time / IMPACT);
      return;
    }
    const out = landed ? (1 - time) / (1 - IMPACT) : time / IMPACT;
    squads.set(id, { at: between(start, end, 0.25 * out), alpha: 1 });
  };

  for (const event of events) {
    switch (event.type) {
      case "squadMoved":
        squads.set(event.squad, { at: along(event.path.map(placeOf), time), alpha: 1 });
        acts.set(event.squad, { clip: "move", time: time * (event.path.length - 1), towards: null });
        break;
      case "squadShoved":
        squads.set(event.target, { at: along(event.path.map(placeOf), 1 - (1 - time) ** 2), alpha: 1 });
        cast(event.squad, hexOf(before, event.target));
        acts.set(event.target, { clip: "hurt", time, towards: null });
        break;
      case "areaStruck":
        reach(event.squad, event.target);
        area.push(...event.hexes);
        if (landed) bursts.push({ at: placeOf(event.target), part: since });
        break;
      case "obstacleRolled": {
        const { obstacle, path, lost } = event;
        const [from, goal] = [path[0] as Hex, path.at(-1) as Hex];
        const part = lost ? Math.min(1, time / FALLS_FROM) : time;
        const at = along(path.map(placeOf), part);
        rolling = {
          ...{ obstacle, from, towards: placeOf(goal), part, steps: path.length - 1 },
          at: lost ? sunk(at, (time - FALLS_FROM) / (1 - FALLS_FROM)) : at,
        };
        acts.set(event.squad, { clip: "kick", time: Math.min(1, IMPACT + time), towards: placeOf(goal) });
        break;
      }
      case "obstacleBurst":
        if (event.shot) reach(event.squad, event.hex);
        area.push(...event.hexes);
        if (landed) bursts.push({ at: placeOf(event.hex), part: since });
        break;
      case "squadHit":
        if (events[0]?.type !== "areaStruck" && events[0]?.type !== "obstacleBurst")
          reach(event.squad, hexOf(before, event.target));
        suffer(event.target);
        if (landed) squads.set(event.target, { at: shaken(centreOf(event.target), time), alpha: 1 });
        break;
      case "squadFell":
      case "poisonHurt":
      case "sideRetreated":
        if (event.type === "squadFell" && event.deep) {
          squads.set(event.squad, { at: sunk(centreOf(event.squad), time), alpha: 1 });
          acts.set(event.squad, { clip: "hurt", time, towards: null });
          break;
        }
        if (event.type === "sideRetreated") {
          flag = { side: event.side, part: Math.min(1, time / FLAG_UP) };
        }
        suffer(event.squad);
        if (landed) squads.set(event.squad, { at: shaken(centreOf(event.squad), time), alpha: 1 });
        break;
      case "spellCast":
        area.push(event.target);
        cast(event.squad, event.target);
        break;
      case "terrainChanged":
        area.push(event.hex);
        cast(event.squad, event.hex);
        break;
      case "barrierRaised":
        area.push(...event.hexes);
        // The first one is the target
        cast(event.squad, event.hexes[0] ?? hexOf(before, event.squad));
        break;
      case "squadHealed":
      case "squadShielded":
      case "squadPoisoned":
        area.push(hexOf(before, event.target));
        cast(event.squad, hexOf(before, event.target));
        break;
      case "squadRouted": {
        // Already on its way down
        if (events.some((other) => other.type === "squadFell" && other.deep)) break;
        const at = squads.get(event.squad)?.at ?? centreOf(event.squad);
        const alpha = 1 - Math.max(0, time - FADE_FROM) / (1 - FADE_FROM);
        // Without health it would no longer be drawn: the entry keeps it on the board until it has faded
        squads.set(event.squad, { at, alpha });
        acts.set(event.squad, { clip: "fall", time: since, towards: null });
        break;
      }
    }
  }
  return {
    beat,
    time,
    battle: landed ? after : before,
    squads,
    acts,
    shot,
    area,
    rolling,
    bursts,
    labels: landed ? labels : [],
    rise: since,
    flag,
  };
}

/** How far a squad has its white flag up. Only who gave up still stands on the side that has lost. */
export function flagOf(battle: BattleState, frame: Pick<Frame, "flag"> | null, squad: Squad): number {
  if (!isStanding(squad)) return 0;
  if (frame?.flag?.side === squad.side) return frame.flag.part;
  return battle.winner && battle.winner !== squad.side ? 1 : 0;
}

const hexOf = (battle: BattleState, id: SquadId): Hex => findSquad(battle, id)?.hex ?? { q: 0, r: 0 };

function between(from: Spot, to: Spot, part: number): Spot {
  const mix = (start: number, end: number) => start + (end - start) * part;
  return { x: mix(from.x, to.x), y: mix(from.y, to.y), height: mix(from.height, to.height) };
}

/** Falling out of sight. */
function sunk(spot: Spot, time: number): Spot {
  return { ...spot, height: spot.height - 16 * Math.max(0, time) ** 2 };
}

export function along(path: readonly Spot[], time: number): Spot {
  const way = time * (path.length - 1);
  const step = Math.min(Math.floor(way), path.length - 2);
  const [from, to] = [path[Math.max(0, step)], path[step + 1]];
  if (!from || !to) return path[0] ?? { x: 0, y: 0, height: 0 };
  return between(from, to, way - step);
}

function shaken({ x, y, height }: Spot, time: number): Spot {
  return { x: x + Math.sin(time * 40) * 4 * (1 - time), y, height };
}
