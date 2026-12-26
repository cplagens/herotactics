// Turns the events of a battle into beats: short scenes one after another, each with a picture for every moment.
// Works out no rules: events carry the results, and the next state of the game has the last word (see director.ts).
import {
  type BattleState,
  findSquad,
  isStanding,
  type Side,
  type Squad,
  type SquadId,
} from "../core/battle/state.ts";
import type { BattleEvent } from "../core/commands.ts";
import { distance, type Hex, hexKey, sameHex } from "../core/hex.ts";
import type { ClipName } from "../story/figure.ts";
import { afterEvent, goalHexes, type Label, labelsOf, spread } from "./after.ts";
import { type Spot, spotOf } from "./hexLayout.ts";

export type Beat = {
  readonly events: readonly BattleEvent[];
  readonly before: BattleState;
  readonly after: BattleState;
  /** Milliseconds at normal speed. 0: nothing to see, only something to tell. */
  readonly duration: number;
  /** Milliseconds more that everything stands still when the blow lands: that gives it weight. */
  readonly hold: number;
  /** With it one side has nobody left. */
  readonly decides: boolean;
  readonly labels: readonly Label[];
};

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
/** Everything stands still for a moment: at any blow, at one that takes a third of the health and more, at the last one. */
const HOLD = { light: 40, heavy: 110, last: 420 };
/** Fire and smoke need their time. */
const BLAST = 1000;
/** So many stones are seen to burst: each costs the device a cloud of its own. */
const STONES = 4;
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
    const decides = [before, after].map(sidesLeft).join() === "2,1";
    const hold = duration > 0 ? holdOf(before, own, decides) : 0;
    beats.push({ events: own, before, after, duration, hold, decides, labels: labelsOf(after, own) });
    before = after;
    index = end;
  }
  return beats;
}

const sidesLeft = ({ squads }: BattleState) =>
  new Set(squads.filter(isStanding).map(({ side }) => side)).size;

function holdOf(before: BattleState, events: readonly BattleEvent[], decides: boolean): number {
  const blows = events.flatMap((event) => (event.type === "squadHit" && event.damage > 0 ? [event] : []));
  const [lead] = events;
  if (blows.length > 0 && decides) return HOLD.last;
  if (isBlast(lead) || lead?.type === "orderGiven") return HOLD.heavy;
  const heavy = blows.some(
    ({ target, damage }) => damage * 3 >= (findSquad(before, target)?.health ?? Number.POSITIVE_INFINITY),
  );
  return heavy ? HOLD.heavy : blows.length > 0 ? HOLD.light : 0;
}

/** How long all of it takes, at normal speed. */
export const lengthOf = ({ duration, hold }: Beat): number => duration + hold;

/** From milliseconds since the beginning to the time of the beat, from 0 to 1. */
export function timeAt({ duration, hold }: Beat, passed: number): number {
  const landing = duration * IMPACT;
  const moving = passed <= landing ? passed : Math.max(landing, passed - hold);
  return duration > 0 ? moving / duration : 1;
}

/** The other way round: milliseconds until this time. What happens with the blow happens before the standstill. */
export const passedAt = ({ duration, hold }: Beat, time: number): number =>
  time * duration + (time > IMPACT ? hold : 0);

/** Hits everybody in its area in the same moment. */
export const isBlast = (lead: BattleEvent | undefined): boolean =>
  lead?.type === "areaStruck" || lead?.type === "obstacleBurst" || lead?.type === "engineFired";

/** An order touches everybody at once. */
const OF_ORDERS: ReadonlySet<BattleEvent["type"]> = new Set([
  "squadHit",
  "squadShielded",
  "squadHealed",
  "squadPoisoned",
  "squadDefended",
  "fireSpread",
  "groundBurnt",
  "obstacleBroken",
]);

function belongsTo(lead: BattleEvent, next: BattleEvent | undefined): boolean {
  if (next?.type === "squadRouted") return true;
  // A spring that has healed somebody dries up
  if (lead.type === "squadHealed") return next?.type === "terrainChanged";
  if (lead.type === "waveCame") return next?.type === "squadHealed";
  if (lead.type === "orderGiven" || lead.type === "boonTaken")
    return next !== undefined && OF_ORDERS.has(next.type);
  if (
    lead.type === "leverPulled" ||
    lead.type === "stonesFell" ||
    lead.type === "groundTurned" ||
    lead.type === "groundGrew"
  )
    return next?.type === "squadHarmed";
  if (lead.type === "groundBroke")
    return (
      next !== undefined && ["squadHarmed", "fireSpread", "groundBurnt", "obstacleBroken"].includes(next.type)
    );
  if (!isBlast(lead)) return false;
  return (
    next?.type === "squadHit" ||
    next?.type === "obstacleBurst" ||
    next?.type === "obstacleBroken" ||
    next?.type === "groundBurnt" ||
    next?.type === "fireSpread"
  );
}

function durationOf(event: BattleEvent): number {
  switch (event.type) {
    case "squadMoved":
      return PER_STEP * Math.max(1, event.path.length - 1);
    case "squadShoved":
    case "squadCarried":
      return Math.max(DEED, PER_STEP * (event.path.length - 1));
    case "obstacleRolled":
      return PER_ROLL * (event.path.length - 1) + (event.lost ? DEED : 0);
    case "areaStruck":
    case "obstacleBurst":
    case "engineFired":
    case "groundBroke":
    case "stonesFell":
    case "orderGiven":
    case "waveCame":
    case "reservesCame":
    case "boonTaken":
      return BLAST;
    case "sideRetreated":
      return SURRENDER;
    case "roundStarted":
    case "barriersFell":
    case "fireSpread":
    case "groundBurnt":
    case "firesOut":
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

  const ordered = ["orderGiven", "waveCame", "boonTaken"].includes(events[0]?.type ?? "");
  for (const event of events) {
    switch (event.type) {
      case "orderGiven": {
        // Everybody has heard it
        const own = before.squads.filter((squad) => squad.side === event.side && isStanding(squad));
        for (const { id } of own) acts.set(id, { clip: "win", time, towards: null });
        area.push(...event.ready.map((id) => hexOf(before, id)));
        break;
      }
      case "squadMoved":
        squads.set(event.squad, { at: along(event.path.map(placeOf), time), alpha: 1 });
        acts.set(event.squad, { clip: "move", time: time * (event.path.length - 1), towards: null });
        break;
      case "squadShoved":
        squads.set(event.target, { at: along(event.path.map(placeOf), 1 - (1 - time) ** 2), alpha: 1 });
        cast(event.squad, hexOf(before, event.target));
        acts.set(event.target, { clip: "hurt", time, towards: null });
        break;
      case "boonTaken":
        acts.set(event.squad, { clip: "win", time, towards: null });
        area.push(...event.changed.map(({ hex }) => hex));
        if (landed)
          for (const { id, hex } of event.changed)
            if (hexOf(before, id) !== hex) squads.set(id, { at: placeOf(hex), alpha: since });
        break;
      case "squadCarried":
        squads.set(event.squad, { at: along(event.path.map(placeOf), time), alpha: 1 });
        acts.set(event.squad, { clip: "hurt", time, towards: null });
        break;
      case "waveCame":
      case "reservesCame":
        area.push(...event.squads.map(({ hex }) => hex));
        if (landed)
          for (const { id, hex } of event.squads) squads.set(id, { at: placeOf(hex), alpha: since });
        break;
      case "squadPassed": {
        // Gone at the one end before it is seen at the other
        const there = time >= IMPACT;
        const alpha = there ? since : 1 - time / IMPACT;
        squads.set(event.squad, { at: placeOf(there ? event.to : event.from), alpha });
        area.push(event.from, event.to);
        break;
      }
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
      case "ringClosed":
        area.push(...event.hexes);
        break;
      case "stonesFell":
        area.push(...event.hexes);
        if (landed)
          for (const hex of spread(event.hexes, STONES)) bursts.push({ at: placeOf(hex), part: since });
        break;
      case "groundGave":
        area.push(event.hex);
        break;
      case "pointWon":
        area.push(...goalHexes(before));
        break;
      case "groundBroke":
        area.push(...event.hexes);
        acts.set(event.squad, { clip: "cast", time, towards: null });
        if (landed) bursts.push({ at: centreOf(event.squad), part: since });
        break;
      case "groundTurned":
      case "groundGrew":
        area.push(...event.changed.map(({ hex }) => hex));
        break;
      case "leverPulled":
        area.push(...event.changed.map(({ hex }) => hex));
        acts.set(event.squad, { clip: "kick", time, towards: placeOf(event.hex) });
        break;
      case "lootTaken":
        area.push(event.hex);
        acts.set(event.squad, { clip: "kick", time, towards: placeOf(event.hex) });
        break;
      case "captiveFreed":
        area.push(event.hex);
        acts.set(event.squad, { clip: "kick", time, towards: placeOf(event.hex) });
        if (landed) {
          squads.set(event.freed.id, { at: placeOf(event.hex), alpha: since });
          acts.set(event.freed.id, { clip: "win", time: since, towards: null });
        }
        break;
      case "engineFired": {
        area.push(...event.hexes);
        const [from, goal] = [placeOf(event.hex), placeOf(event.hexes.at(-1) ?? event.hex)];
        acts.set(event.squad, { clip: "kick", time, towards: from });
        if (!landed) shot = between(from, goal, time / IMPACT);
        break;
      }
      case "obstacleBurst":
        if (event.shot) reach(event.squad, event.hex);
        area.push(...event.hexes);
        if (landed) bursts.push({ at: placeOf(event.hex), part: since });
        break;
      case "squadHit":
        if (!ordered && !isBlast(events[0])) reach(event.squad, hexOf(before, event.target));
        suffer(event.target);
        if (landed) squads.set(event.target, { at: shaken(centreOf(event.target), time), alpha: 1 });
        break;
      case "squadFell":
      case "squadHarmed":
      case "squadCrashed":
      case "trapSprung":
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
        if (event.type === "squadCrashed" && event.by) cast(event.by, hexOf(before, event.squad));
        suffer(event.squad);
        if (landed) squads.set(event.squad, { at: shaken(centreOf(event.squad), time), alpha: 1 });
        break;
      case "spellCast":
        area.push(event.target);
        cast(event.squad, event.target);
        break;
      case "terrainChanged":
      case "trapSet":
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
        if (!ordered) cast(event.squad, hexOf(before, event.target));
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
