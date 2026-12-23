// War, truce and peace between those who play (GAME_DESIGN §4.6). War is where every pair begins and has no entry.
import type { RuleError } from "../commands.ts";
import type { Hex } from "../hex.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import {
  cityOn,
  guardOn,
  heroOn,
  type Offer,
  type Treaty,
  type TreatyKind,
  type WorldState,
} from "./state.ts";

/** Days for which a truce holds, the one on which it is made not counted. */
export const TRUCE = 10;

type Step = { readonly world: WorldState; readonly events: readonly WorldEvent[] };

/** The treaty between two factions as long as it holds, null: they are at war. */
export function treatyOf(world: WorldState, one: FactionId, other: FactionId): Treaty | null {
  return (
    world.treaties.find(
      ({ between, until }) =>
        between.includes(one) &&
        between.includes(other) &&
        one !== other &&
        (until === null || world.day <= until),
    ) ?? null
  );
}

/** Whether somebody with a treaty stands or lives there: nobody may enter, and nobody has to fight. */
export function isBarred(world: WorldState, hex: Hex, faction: FactionId): boolean {
  if (guardOn(world, hex)) return false;
  return [heroOn(world, hex), cityOn(world, hex)].some(
    (holder) => holder !== undefined && treatyOf(world, faction, holder.faction) !== null,
  );
}

const without = (offers: readonly Offer[], from: FactionId, to: FactionId) =>
  offers.filter((offer) => offer.from !== from || offer.to !== to);

export function offerRefusal(world: WorldState, to: FactionId, kind: TreatyKind): RuleError | null {
  const from = world.turn;
  if (to === from || !world.factions.includes(to)) return "nobodyThere";
  // A peace can follow a truce, nothing else can follow a treaty
  const treaty = treatyOf(world, from, to);
  if (treaty && (treaty.kind === "peace" || kind === "truce")) return "haveTreaty";
  return world.offers.some((offer) => offer.from === from && offer.to === to) ? "alreadyOffered" : null;
}

/** The other one answers when it is their turn. */
export function offerTreaty(world: WorldState, to: FactionId, kind: TreatyKind): Step | RuleError {
  const from = world.turn;
  const refusal = offerRefusal(world, to, kind);
  if (refusal) return refusal;
  return {
    world: { ...world, offers: [...world.offers, { from, to, kind }] },
    events: [{ type: "treatyOffered", faction: from, to, kind }],
  };
}

export function answerOffer(world: WorldState, from: FactionId, accept: boolean): Step | RuleError {
  const faction = world.turn;
  const offer = world.offers.find((one) => one.from === from && one.to === faction);
  if (!offer) return "noOffer";
  const { kind } = offer;
  // Both may have offered the same
  const offers = without(without(world.offers, from, faction), faction, from);
  if (!accept) {
    return {
      world: { ...world, offers: without(world.offers, from, faction) },
      events: [{ type: "offerRefused", faction, from, kind }],
    };
  }
  const until = kind === "truce" ? world.day + TRUCE : null;
  const before = treatyOf(world, faction, from);
  const treaty: Treaty = { between: [from, faction], kind, since: before?.since ?? world.day, until };
  return {
    world: { ...world, offers, treaties: [...world.treaties.filter((one) => one !== before), treaty] },
    events: [{ type: "treatyMade", faction, with: from, kind, until }],
  };
}

/** One that is not over tomorrow anyway. */
export function isBreakable(world: WorldState, other: FactionId): boolean {
  const treaty = treatyOf(world, world.turn, other);
  return treaty !== null && treaty.until !== world.day;
}

/** Announced today, over tomorrow: the other one has a turn to get ready for it. */
export function breakTreaty(world: WorldState, other: FactionId): Step | RuleError {
  const faction = world.turn;
  const treaty = treatyOf(world, faction, other);
  if (!treaty || !isBreakable(world, other)) return "noTreaty";
  return {
    world: {
      ...world,
      treaties: world.treaties.map((one) => (one === treaty ? { ...one, until: world.day } : one)),
      broken: [
        ...world.broken.filter((one) => one.by !== faction || one.to !== other),
        { by: faction, to: other, day: world.day },
      ],
    },
    events: [{ type: "treatyBroken", faction, with: other }],
  };
}

/** The end of a turn: what nobody has answered is refused. */
export function offersLapse(world: WorldState): Step {
  const { turn: faction } = world;
  const open = world.offers.filter(({ to }) => to === faction);
  if (open.length === 0) return { world, events: [] };
  return {
    world: { ...world, offers: world.offers.filter(({ to }) => to !== faction) },
    events: open.map(({ from, kind }) => ({ type: "offerRefused", faction, from, kind })),
  };
}

/** The morning of a faction: which of its treaties are over since yesterday. */
export function treatiesEnd(before: WorldState): Step {
  const { turn: faction, day } = before;
  const events = before.treaties.flatMap(({ between, until }): WorldEvent[] => {
    const other = between.find((one) => one !== faction);
    return until === day - 1 && between.includes(faction) && other
      ? [{ type: "treatyOver", faction, with: other }]
      : [];
  });
  const treaties = before.treaties.filter(({ until }) => until === null || until >= day - 1);
  return { world: treaties.length < before.treaties.length ? { ...before, treaties } : before, events };
}

/** Whoever is out of the game has no treaties any more. */
export const forgotten = (world: WorldState, faction: FactionId): WorldState => ({
  ...world,
  treaties: world.treaties.filter(({ between }) => !between.includes(faction)),
  offers: world.offers.filter(({ from, to }) => from !== faction && to !== faction),
  broken: world.broken.filter(({ by, to }) => by !== faction && to !== faction),
});
