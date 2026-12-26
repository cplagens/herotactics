// Enemies who come back (GAME_DESIGN §6): whoever has routed somebody of the player and still stands at the end is
// remembered, one for each faction. The next time it leads the way, stronger, and there is a price on its head.
import type { Amounts, LadderDef, LadderStepDef } from "../story/types.ts";
import type { BattleState } from "./battle/state.ts";
import type { LadderState } from "./ladder.ts";
import type { Feat } from "./ladderDeeds.ts";
import { createRng, seedRng } from "./rng.ts";
import type { FactionId } from "./state.ts";

export type Rival = {
  /** Position in the names of its faction. */
  readonly name: number;
  readonly role: number;
  /** From 1: one more each time it gets away. */
  readonly level: number;
  /** How many of the player's squads it has routed so far. */
  readonly routed: number;
};
export type Rivals = Readonly<Record<FactionId, Rival>>;
/** `beaten` brings the price, the others will be back. */
export type RivalNews = {
  readonly kind: "new" | "stronger" | "beaten";
  readonly faction: FactionId;
  readonly rival: Rival;
};

type Foes = LadderStepDef["foes"];

/** The enemies of a battle with the rival among them: in the place of its role, or else of the lowest rank. */
export function withRival(
  foes: Foes,
  rival: Rival | undefined,
): { readonly foes: Foes; readonly at: number } {
  if (!rival || foes.length === 0) return { foes, at: -1 };
  const same = foes.flatMap(({ role, rank }, index) => (role === rival.role ? [{ rank, index }] : []));
  // The highest of its kind: who comes back is not the least of them
  const own = same.sort((a, b) => b.rank - a.rank)[0]?.index;
  if (own !== undefined) return { foes, at: own };
  const lowest = Math.min(...foes.map(({ rank }) => rank));
  const at = foes.findIndex(({ rank }) => rank === lowest);
  return { foes: foes.map((foe, index) => (index === at ? { ...foe, role: rival.role } : foe)), at };
}

export const nameOfRival = ({ names }: LadderDef, faction: FactionId, { name }: Rival): string =>
  names?.[faction]?.[name] ?? "?";

/** What it has on top of what everybody of its kind has. */
export const rivalShield = ({ rivals }: LadderDef, { level }: Rival): number => level * (rivals?.shield ?? 0);

/** What it brings to beat it. */
export const priceOf = ({ rivals }: LadderDef, { level }: Rival): Amounts =>
  Object.fromEntries(Object.entries(rivals?.price ?? {}).map(([id, amount]) => [id, amount * level]));

/** After a battle: whether the rival got away, or somebody has become one. `feats`: from `tally()`. */
export function settleRival(
  def: LadderDef,
  { rivals = {}, seed, fought }: Pick<LadderState, "rivals" | "seed" | "fought">,
  { foes: usual }: LadderStepDef,
  battle: BattleState,
  feats: ReadonlyMap<string, Feat>,
): { readonly rivals: Rivals; readonly news: RivalNews | null } {
  if (!def.rivals) return { rivals, news: null };
  const faction = battle.sides.defender;
  const before = rivals[faction];
  const { foes, at } = withRival(usual, before);
  const stands = (index: number) =>
    battle.squads.some(({ id, health }) => id === `d${index + 1}` && health > 0);
  const routedBy = (index: number) => feats.get(`d${index + 1}`)?.routed ?? 0;
  if (before) {
    if (!stands(at)) {
      const { [faction]: _, ...others } = rivals;
      return { rivals: others, news: { kind: "beaten", faction, rival: before } };
    }
    const level = Math.min(def.rivals.most, before.level + 1);
    const rival = { ...before, level, routed: before.routed + routedBy(at) };
    return { rivals: { ...rivals, [faction]: rival }, news: { kind: "stronger", faction, rival } };
  }
  const [worst] = foes
    .map(({ role }, index) => ({ role, index, routed: routedBy(index) }))
    .filter(({ index, routed }) => routed > 0 && stands(index))
    .sort(
      (a, b) =>
        b.routed - a.routed ||
        (feats.get(`d${b.index + 1}`)?.damage ?? 0) - (feats.get(`d${a.index + 1}`)?.damage ?? 0),
    );
  const all = def.names?.[faction]?.length ?? 0;
  if (!worst || all === 0) return { rivals, news: null };
  const name = createRng(seedRng(seed, `rival ${fought}`)).int(all);
  const rival: Rival = { name, role: worst.role, level: 1, routed: worst.routed };
  return { rivals: { ...rivals, [faction]: rival }, news: { kind: "new", faction, rival } };
}

/** From storage: whatever does not fit is left out. */
export function readRivals(def: LadderDef, stored: unknown): { readonly rivals?: Rivals } {
  if (!def.rivals || typeof stored !== "object" || stored === null) return {};
  const most = def.rivals.most;
  const within = (value: unknown, least: number, below: number): value is number =>
    Number.isSafeInteger(value) && Number(value) >= least && Number(value) < below;
  const rivals = Object.entries(stored as Record<string, Partial<Rival> | null>).flatMap(
    ([faction, rival]): [string, Rival][] => {
      const army = Object.hasOwn(def.armies, faction) ? (def.armies[faction]?.length ?? 0) : 0;
      const { name, role, level, routed } = rival ?? {};
      if (!within(name, 0, def.names?.[faction]?.length ?? 0) || !within(role, 0, army)) return [];
      if (!within(level, 1, most + 1) || !within(routed, 0, 1_000_000)) return [];
      return [[faction, { name, role, level, routed }]];
    },
  );
  return rivals.length > 0 ? { rivals: Object.fromEntries(rivals) } : {};
}
