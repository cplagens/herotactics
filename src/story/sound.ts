// What a battle of a story sounds like. Files are made by `npm run sounds`, their sources stand in docs/ASSETS.md.

// The catalogue of moments that can be heard (view/cues.ts)
export type SoundCue =
  | "step"
  | "swing"
  | "strike"
  | "shoot"
  | "impact"
  // A blow that the shield or the armour takes
  | "block"
  | "cast"
  | "push"
  | "heal"
  | "shield"
  | "poison"
  | "barrier"
  | "kick"
  | "roll"
  | "burst"
  | "break"
  // Down into a chasm
  | "drop"
  // Somebody falls and does not get up
  | "rout"
  | "retreat"
  | "win"
  | "lose";

// Files in the look/ folder of the pack, one of them at random
export type SoundDef = {
  readonly files: readonly string[];
  // Percent. Missing = 100
  readonly loud?: number;
};
export type SoundDefs = Readonly<Partial<Record<SoundCue, SoundDef>>>;

export type SoundsLook = {
  readonly cues: SoundDefs;
  // By unit id, instead of the usual ones
  readonly units?: Readonly<Record<string, SoundDefs>>;
};

// One piece for each faction, by faction id. Files are made by `npm run music`
export type MusicLook = Readonly<
  Record<
    string,
    {
      readonly file: string;
      // Percent. Missing = 100
      readonly loud?: number;
    }
  >
>;
