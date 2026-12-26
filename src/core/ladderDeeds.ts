// Who the squads of a ladder are (GAME_DESIGN §6): each has a name and remembers what it has done. It changes nothing in
// a battle, but it is the reason to miss somebody.
import type { LadderDef } from "../story/types.ts";
import { type BattleState, findSquad, type SquadId } from "./battle/state.ts";
import type { BattleEvent } from "./commands.ts";
import type { LadderSquad, LadderState } from "./ladder.ts";
import { createRng, seedRng } from "./rng.ts";
import { kindOf } from "./rules.ts";

/** What a squad has done in one battle. */
export type Feat = {
  /** Health that enemies have lost to it, without what their shields took. */
  readonly damage: number;
  readonly routed: number;
  /** How many of the routed have led the enemies. */
  readonly leaders: number;
};
/** All battles together. */
export type Deeds = Feat & { readonly battles: number };

type Army = Pick<LadderState, "faction" | "seed" | "fought" | "squads">;

/** Null in a ladder without names. */
export const nameOf = (
  { names }: LadderDef,
  { faction }: Pick<LadderState, "faction">,
  { name }: Pick<LadderSquad, "name">,
): string | null => (name === undefined ? null : (names?.[faction]?.[name] ?? null));

/** For somebody who joins now: a name that nobody else has at the moment. Empty in a ladder without names. */
export function freshName({ names }: LadderDef, { faction, seed, fought, squads }: Army): { name?: number } {
  const all = names?.[faction] ?? [];
  const free = all.flatMap((_, index) => (squads.some(({ name }) => name === index) ? [] : [index]));
  const [name] = createRng(seedRng(seed, `name ${fought} ${squads.length}`)).shuffled(free);
  return name === undefined ? {} : { name };
}

/** From storage: names are given to whoever has none, or one that does not fit. Deeds that are none are left out. */
export function readDeeds(def: LadderDef, army: Army): readonly LadderSquad[] {
  const done: LadderSquad[] = [];
  const taken = new Set<unknown>();
  // First those who have one, so that nobody new takes it away
  const fits = army.squads.map(({ name }) => {
    const own = Number.isSafeInteger(name) && nameOf(def, army, { name: Number(name) }) !== null;
    if (!own || taken.has(name)) return false;
    taken.add(name);
    return true;
  });
  const named = army.squads.filter((_, index) => fits[index]);
  army.squads.forEach(({ name, deeds, ...squad }, index) => {
    const others = [...named, ...done];
    const given = fits[index] ? { name: Number(name) } : freshName(def, { ...army, squads: others });
    done.push({ ...squad, ...given, ...(areDeeds(deeds) && { deeds }) });
  });
  return done;
}

export const areDeeds = (deeds: unknown): deeds is Deeds =>
  typeof deeds === "object" &&
  deeds !== null &&
  ["battles", "damage", "routed", "leaders"].every((key) => {
    const value = (deeds as Record<string, unknown>)[key];
    return Number.isSafeInteger(value) && Number(value) >= 0;
  });

const NOTHING: Deeds = { battles: 0, damage: 0, routed: 0, leaders: 0 };

export const addDeeds = (one: Deeds = NOTHING, other: Partial<Deeds> = {}): Deeds => ({
  battles: one.battles + (other.battles ?? 0),
  damage: one.damage + (other.damage ?? 0),
  routed: one.routed + (other.routed ?? 0),
  leaders: one.leaders + (other.leaders ?? 0),
});

/** Who has done what in a battle, from its events. Whatever hits the own side counts for nobody. */
export function tally(
  start: BattleState,
  events: readonly BattleEvent[],
  { bosses = {} }: Pick<LadderDef, "bosses"> = {},
): ReadonlyMap<SquadId, Feat> {
  const feats = new Map<SquadId, Feat>();
  const leaders = new Set(Object.values(bosses));
  const poisoners = new Map<SquadId, SquadId>();
  /** Behind the last loss of a squad. */
  const last = new Map<SquadId, SquadId>();
  let acting = start.active;
  const against = (by: SquadId, target: SquadId, damage: number) => {
    last.set(target, by);
    credit(by, target, { damage });
  };
  const credit = (by: SquadId | undefined, target: SquadId, more: Partial<Feat>) => {
    const [own, foe] = [by === undefined ? null : findSquad(start, by), findSquad(start, target)];
    if (!own || !foe || own.side === foe.side) return;
    const { battles: _, ...feat } = addDeeds({ ...NOTHING, ...feats.get(own.id) }, more);
    feats.set(own.id, feat);
  };
  for (const event of events) {
    switch (event.type) {
      case "turnStarted":
        acting = event.squad;
        break;
      case "squadHit":
        against(event.squad, event.target, event.damage);
        break;
      case "squadPoisoned":
        poisoners.set(event.target, event.squad);
        break;
      case "poisonHurt":
        against(poisoners.get(event.squad) ?? event.squad, event.squad, event.damage);
        break;
      // Shoved, or caught by what somebody has set off. Whoever walks into it in their own turn has nobody to blame
      case "squadFell":
      case "squadHarmed":
      case "squadCrashed":
        against(acting, event.squad, event.damage);
        break;
      case "squadRouted": {
        const unit = findSquad(start, event.squad)?.unit;
        const leader = unit !== undefined && leaders.has(kindOf(unit));
        credit(last.get(event.squad), event.squad, { routed: 1, leaders: leader ? 1 : 0 });
        break;
      }
    }
  }
  return feats;
}

/** Whoever has taken the most from the enemies, the first of equals. Null if nobody has. */
export function bestOf(
  squads: readonly Pick<LadderSquad, "id">[],
  feats: ReadonlyMap<SquadId, Feat>,
): (Feat & { readonly id: string }) | null {
  let best: (Feat & { readonly id: string }) | null = null;
  for (const { id } of squads) {
    const feat = feats.get(id);
    if (feat && feat.damage > (best?.damage ?? 0)) best = { id, ...feat };
  }
  return best;
}
