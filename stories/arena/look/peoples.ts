// What all figures of the Arena are made of: colours of the kit, movements by weapon, and what the members of one faction
// have in common. Used by models.ts and unlocked.ts.
import type { PartDef, Vec } from "../../../src/story/figure.ts";
import type { HaloDef, ModelDef, MoveDefs } from "../../../src/story/model.ts";
import type { Colour } from "../../../src/story/types.ts";
import { FORMS } from "../factions/ranks.ts";

export type Paints = NonNullable<ModelDef["paint"]>;

export const body = (name: string, ...more: readonly string[]) => [
  ...["ArmLeft", "ArmRight", "Body", "LegLeft", "LegRight"].map((part) => `${name}_${part}`),
  ...more,
];
export const skull = (name: string, head = "Head") => [head, "Jaw", "Eyes"].map((part) => `${name}_${part}`);

// Colours of the kit
export const SKIN: readonly Colour[] = ["#ebbc93", "#f5bd98", "#f5ba94", "#f4b690", "#f3b189", "#d9ad7b"];
export const skin = (to: Colour): Paints => SKIN.map((from) => [from, to] as const);
export const STEEL: readonly Colour[] = ["#737c81", "#98a4aa"];
export const steel = (to: Colour): Paints => STEEL.map((from) => [from, to] as const);
export const RED: readonly Colour[] = ["#e95659", "#cc252c", "#921e38", "#d52c31", "#b12030"];
export const GREEN: readonly Colour[] = ["#009156", "#06785c", "#028858", "#09574d", "#008554"];
export const PURPLE: readonly Colour[] = ["#4c4876", "#5c5888", "#302d51"];
export const PINK: readonly Colour[] = ["#ac1a5d", "#8c1b52"];
export const WINE: readonly Colour[] = ["#7b243e", "#5c2239", "#80253f", "#4b2036", "#6d233c", "#8c2541"];
export const BLUE: readonly Colour[] = ["#506e84", "#4a667a"];
export const cloth = (from: readonly Colour[], to: Colour | "faction"): Paints =>
  from.map((one) => [one, to] as const);
export const BONE: readonly Colour[] = ["#dfbb98", "#d4a77b", "#ecd7c2"];
export const HAIR = { beard: "#928a82", brown: "#a05f47", black: "#222224" } as const;

// Movements by what somebody holds
export const ONE_HAND: MoveDefs = { strike: { clip: "1H_Melee_Attack_Slice_Diagonal", hit: 0.42 } };
export const STAB: MoveDefs = { strike: { clip: "1H_Melee_Attack_Stab", hit: 0.4 } };
export const TWO_HANDS: MoveDefs = {
  idle: { clip: "2H_Melee_Idle" },
  strike: { clip: "2H_Melee_Attack_Chop", hit: 0.5 },
  cast: { clip: "2H_Melee_Attack_Spin", hit: 0.45 },
};
export const TWO_WEAPONS: MoveDefs = { strike: { clip: "Dualwield_Melee_Attack_Slice", hit: 0.42 } };
export const BASH: MoveDefs = { ...ONE_HAND, cast: { clip: "Block_Attack", hit: 0.4 } };
export const CROSSBOW: MoveDefs = {
  shoot: { clip: "2H_Ranged_Shoot", hit: 0.3 },
  cast: { clip: "2H_Ranged_Shoot", hit: 0.3 },
  strike: { clip: "Unarmed_Melee_Attack_Punch_A", hit: 0.4 },
};
export const THROW: MoveDefs = {
  shoot: { clip: "Throw", hit: 0.45 },
  cast: { clip: "Throw", hit: 0.45 },
  ...ONE_HAND,
};
export const STAFF: MoveDefs = {
  shoot: { clip: "Spellcast_Shoot", hit: 0.4 },
  cast: { clip: "Spellcast_Raise", hit: 0.5 },
  strike: { clip: "1H_Melee_Attack_Chop", hit: 0.4 },
};

// Our own additions, seen from the joint of the head: [left, up, forward]
export const mirrored = ([x, y, z]: Vec): Vec => [-x, y, z];
export function both(part: Extract<PartDef, { shape: "limb" }>): PartDef[] {
  return [part, { ...part, from: mirrored(part.from), to: mirrored(part.to) }];
}
export const horns = (paint: Colour, long: number): PartDef[] => [
  ...both({
    ...{ shape: "limb", bone: "head", paint, width: [0.13, 0.1] },
    ...{ from: [0.34, 0.78, 0.1], to: [0.62, 0.95, 0.12] },
  }),
  ...both({
    ...{ shape: "limb", bone: "head", paint, width: [0.1, 0.015] },
    ...{ from: [0.61, 0.94, 0.12], to: [0.7, 0.95 + long, 0.22] },
  }),
];
export const tusks = both({
  ...{ shape: "limb", bone: "head", paint: "#f5ecd2", width: [0.065, 0.012] },
  ...{ from: [0.17, 0.16, 0.47], to: [0.21, 0.4, 0.56] },
});
export const ears = (paint: Colour, long: number): PartDef[] =>
  both({
    ...{ shape: "limb", bone: "head", paint, width: [0.12, 0.012] },
    ...{ from: [0.44, 0.42, 0.02], to: [0.5 + long, 0.62 + long * 0.35, -0.16] },
  });
export const beard = (paint: Colour): PartDef[] => [
  { shape: "ball", bone: "head", paint, at: [0, 0.1, 0.36], size: [0.33, 0.25, 0.2] },
  { shape: "limb", bone: "head", paint, from: [0, 0.02, 0.44], to: [0, -0.44, 0.52], width: [0.24, 0.05] },
];
/** Soft light at the end of a staff, or wherever else. */
export const shine = (colour: Colour, at: Vec = [0, 0.95, 0], bone = "handslot.r", size = 1): HaloDef[] => [
  { bone, at, colour, size },
];
/** The heads of the kit without a hat are bald from behind. */
export const hair = (paint: Colour): PartDef => ({
  ...{ shape: "ball", bone: "head", paint, at: [0, 0.56, -0.12], size: [0.52, 0.44, 0.46] },
});
export const tail = (paint: Colour): PartDef[] => [
  { shape: "limb", bone: "hips", paint, from: [0, 0.05, -0.25], to: [0, -0.1, -0.75], width: [0.09, 0.06] },
  { shape: "limb", bone: "hips", paint, from: [0, -0.1, -0.74], to: [0, 0.3, -1.05], width: [0.06, 0.02] },
];

// Peoples: what all of one faction have in common
export const human = (def: ModelDef): ModelDef => def;
export const ORC = "#79a445";
export const orc = ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
  size: [1.1, 1.03],
  ...def,
  paint: [...skin(ORC), [HAIR.beard, "#3a2f2a"], ...paint],
  extra: [...tusks, ...ears(ORC, 0.12), ...extra],
});
export const ELF = "#8d83b8";
export const elf = ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
  size: [0.9, 1.05],
  head: 0.92,
  ...def,
  paint: [...skin(ELF), [HAIR.brown, "#e8e6f2"], ["#81412f", "#c9c4de"], [HAIR.black, "#efedf7"], ...paint],
  extra: [...ears(ELF, 0.34), ...extra],
});
export const DEVIL = "#c8402f";
export const devil =
  (long: number) =>
  ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
    ...def,
    paint: [
      ...skin(DEVIL),
      [HAIR.beard, "#2b1a1c"],
      [HAIR.brown, "#2b1a1c"],
      [HAIR.black, "#1d1214"],
      ...paint,
    ],
    extra: [...horns("#efe0c0", long), ...tail(DEVIL), ...extra],
  });
export const dwarf =
  (mane: Colour) =>
  ({ paint = [], extra = [], ...def }: ModelDef): ModelDef => ({
    size: [1.12, 0.8],
    head: 1.06,
    ...def,
    paint: [[HAIR.beard, mane], ["#736762", mane], [HAIR.brown, mane], [HAIR.black, mane], ...paint],
    extra: [...beard(mane), hair(mane), ...extra],
  });
export const dead = (def: ModelDef): ModelDef => ({
  size: [0.98, 1],
  ...def,
  paint: [...cloth(BONE, "#e6dcc4"), ...(def.paint ?? [])],
});

/** The three ranks of a kind. `more`: what comes on top of the rank before. */
export function kind(id: string, def: ModelDef, ...more: readonly Partial<ModelDef>[]): [string, ModelDef][] {
  let now = def;
  return [1, 2, 3].flatMap((rank) => {
    const extra = more[rank - 2];
    if (extra) now = { ...now, ...extra, paint: [...(extra.paint ?? []), ...(now.paint ?? [])] };
    const grown = 1 + 0.07 * (rank - 1);
    const [wide, high] = now.size ?? [1, 1];
    const model = { ...now, size: [wide * grown, high * grown] } satisfies ModelDef;
    return FORMS.filter((form) => form.rank === rank).map(({ end }): [string, ModelDef] => [
      `unit.${id}${end}`,
      model,
    ]);
  });
}
export const GOLD: Colour = "#e0b04a";
