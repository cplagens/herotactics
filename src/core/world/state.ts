// State of the world map (GAME_DESIGN §4). Terrain stays in the rules: what changes it follows from the day.
import type { Amounts, WorldDef } from "../../story/types.ts";
import type { SquadId } from "../battle/state.ts";
import { type Hex, type HexKey, hexKey, sameHex } from "../hex.ts";
import { type Field, type FieldMap, readMap } from "../map.ts";
import { fieldsOn } from "../modules/terrainCycle.ts";
import { findWorld, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";

export type HeroId = SquadId;

/** A squad on its way, outside of battles. */
export type ArmySquad = {
  readonly id: SquadId;
  readonly unit: string;
  readonly health: number;
  /** Since it has become what it is. */
  readonly experience: number;
};

export type Hero = {
  /** Also the id of the hero's squad in a battle. */
  readonly id: HeroId;
  /** The hero of the story. */
  readonly unit: string;
  readonly faction: FactionId;
  readonly hex: Hex;
  /** Points left for today. */
  readonly moves: number;
  readonly health: number;
  /** Of the whole life: the level follows from it. */
  readonly experience: number;
  /** Ids of the story, in the order in which they were learned. */
  readonly skills: readonly string[];
  readonly squads: readonly ArmySquad[];
};

/** Named by its hex. */
export type City = {
  readonly hex: Hex;
  readonly faction: FactionId;
  /** How many buildings fit in, with the one under construction. */
  readonly slots: number;
  /** Ids of the story, in the order in which they were built. */
  readonly buildings: readonly string[];
  /** `days`: mornings until it stands. */
  readonly site: { readonly building: string; readonly days: number } | null;
  /** Whether a squad has been hired today. */
  readonly recruited: boolean;
};

/** Named by its hex as well. */
export type Outpost = {
  readonly hex: Hex;
  /** The kind, an id of the story. */
  readonly outpost: string;
  readonly owner: FactionId | null;
};

/** Stays in its place until someone beats it. */
export type Guard = {
  readonly id: string;
  readonly faction: FactionId;
  readonly hex: Hex;
  readonly squads: readonly ArmySquad[];
  readonly reward: Amounts;
  /** They keep up: percent of the might of an attacker that they reach at least, with others who join them. 0 = never. */
  readonly match: number;
};

/** Something to find. Whoever has explored its hex knows of it. */
export type Find = {
  readonly id: string;
  readonly hex: Hex;
  /** The kind, an id of the story. */
  readonly find: string;
  /** Put there by a rule module: it does not stay forever. */
  readonly passing: boolean;
};

/** Places as a faction has last seen them. Those in sight are always as they are now. */
export type Memory = {
  /** From outside: without what goes on in them. */
  readonly cities: readonly City[];
  readonly outposts: readonly Outpost[];
  readonly guards: readonly Guard[];
  readonly finds: readonly Find[];
};

/** `militia`: citizens who defend their city, or whoever joins the guards, together with whoever else stands there. */
export type Clash = { readonly hero: HeroId; readonly hex: Hex; readonly militia: readonly ArmySquad[] };

/** A hero who was routed or has fled. `days`: mornings until they are back. */
export type Away = { readonly hero: Hero; readonly days: number };

export type TreatyKind = "truce" | "peace";
/** `since`: the day on which they stopped fighting. `until`: the last day, null without an end. */
export type Treaty = {
  readonly between: readonly [FactionId, FactionId];
  readonly kind: TreatyKind;
  readonly since: number;
  readonly until: number | null;
};
/** Waits for the turn of the other one. */
export type Offer = { readonly from: FactionId; readonly to: FactionId; readonly kind: OfferKind };
/** Surrender is no treaty: whoever offers it is out once the other one agrees. */
export type OfferKind = TreatyKind | "surrender";

/** What a map drawn for this game is like. Everything else of it stands in the state anyway. */
export type DrawnMap = Pick<WorldDef, "id" | "legend" | "rows" | "grounds" | "starts">;

export type WorldState = {
  /** Id of the world in the story. */
  readonly id: string;
  /** Null for the maps that come with the story. */
  readonly drawn: DrawnMap | null;
  /** From 1. */
  readonly day: number;
  /** Everyone who is still in the game, in the order of their turns. */
  readonly factions: readonly FactionId[];
  readonly turn: FactionId;
  readonly heroes: readonly Hero[];
  readonly cities: readonly City[];
  readonly outposts: readonly Outpost[];
  readonly guards: readonly Guard[];
  readonly finds: readonly Find[];
  readonly away: readonly Away[];
  /** For how many mornings each faction has had no city. Everyone knows. */
  readonly exile: Readonly<Record<FactionId, number>>;
  /** By a rule module: for how many mornings each faction has held enough places. Everyone knows. */
  readonly ritual: Readonly<Record<FactionId, number>>;
  readonly treaties: readonly Treaty[];
  readonly offers: readonly Offer[];
  /** Who has ended a treaty before its time, with whom, and when. Nobody forgets that soon. */
  readonly broken: readonly { readonly by: FactionId; readonly to: FactionId; readonly day: number }[];
  /** What `by` has paid `to` in tribute: worth so many `points` to them on that day. */
  readonly gifts: readonly {
    readonly by: FactionId;
    readonly to: FactionId;
    readonly day: number;
    readonly points: number;
  }[];
  /** Then the game is over. */
  readonly winner: FactionId | null;
  /** The battle that is running: who has attacked, and which hex they want to enter. */
  readonly clash: Clash | null;
  readonly purses: Readonly<Record<FactionId, Amounts>>;
  /** What each faction has ever seen. */
  readonly explored: Readonly<Record<FactionId, readonly HexKey[]>>;
  /** What each faction knows of the places there. */
  readonly remembered: Readonly<Record<FactionId, Memory>>;
  /** For the next squad, guard or find: ids are never used twice. */
  readonly nextId: number;
};

// Read once for each pack: everything on the world map asks for it
const read = new WeakMap<object, FieldMap>();

type MapOf = Pick<WorldState, "id" | "drawn">;

export const mapOf = (rules: Rules, { id, drawn }: MapOf): DrawnMap => drawn ?? findWorld(rules, id);

/** The map as it was drawn. */
export function originalFields(rules: Rules, world: MapOf): FieldMap {
  const def = mapOf(rules, world);
  const fields = read.get(def) ?? readMap(def);
  read.set(def, fields);
  return fields;
}

/** All fields as they are on a day, today if it is not given. What a faction may see: `knownFields`. */
export function worldFields(
  rules: Rules,
  world: MapOf & Pick<WorldState, "day">,
  day: number = world.day,
): FieldMap {
  return fieldsOn(rules, world.id, originalFields(rules, world), day);
}

export function fieldAt(rules: Rules, world: WorldState, hex: Hex): Field | undefined {
  return worldFields(rules, world).get(hexKey(hex));
}

export function findHero(world: WorldState, id: HeroId): Hero | undefined {
  return world.heroes.find((hero) => hero.id === id);
}

export function heroOn(world: WorldState, hex: Hex): Hero | undefined {
  return world.heroes.find((hero) => sameHex(hero.hex, hex));
}

export function cityOn(world: WorldState, hex: Hex): City | undefined {
  return world.cities.find((city) => sameHex(city.hex, hex));
}

export function outpostOn(world: WorldState, hex: Hex): Outpost | undefined {
  return world.outposts.find((outpost) => sameHex(outpost.hex, hex));
}

export function guardOn(world: WorldState, hex: Hex): Guard | undefined {
  return world.guards.find((guard) => sameHex(guard.hex, hex));
}

export function findOn(world: WorldState, hex: Hex): Find | undefined {
  return world.finds.find((find) => sameHex(find.hex, hex));
}

/** Whoever holds the hex: guards, or a hero, the citizens of a city, or both. */
type Defence = {
  readonly faction: FactionId;
  readonly guard: Guard | null;
  readonly host: Hero | null;
  readonly militia: readonly ArmySquad[];
};

/** The two who fight, null while nobody does. */
export function clashOf(world: WorldState): { readonly hero: Hero; readonly defence: Defence } | null {
  const { clash } = world;
  const hero = clash && findHero(world, clash.hero);
  if (!clash || !hero) return null;
  const { hex, militia } = clash;
  const guard = guardOn(world, hex) ?? null;
  const host = guard ? null : (heroOn(world, hex) ?? null);
  const faction = (guard ?? host ?? cityOn(world, hex))?.faction;
  return faction === undefined ? null : { hero, defence: { faction, guard, host, militia } };
}

export function changeHero(world: WorldState, id: HeroId, change: Partial<Hero>): WorldState {
  return { ...world, heroes: world.heroes.map((hero) => (hero.id === id ? { ...hero, ...change } : hero)) };
}
