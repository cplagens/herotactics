// What a battle of a story throws into the air: fire, smoke, sparks, magic. Only for battles in three dimensions.
import type { SoundCue } from "./sound.ts";
import type { Colour } from "./types.ts";

// The moments are those that can be heard (view/moments.ts), and "fly": along the way of a shot, while it is in the air
export type EffectCue = SoundCue | "fly";

// One cloud of particles. Lengths: a hex is about 2.3 wide, a figure 2.4 high. All ways are for its whole life and differ a
// little from particle to particle
export type PuffDef = {
  readonly many: number;
  // One after the other in the course of its life
  readonly colours: readonly Colour[];
  // How wide in the beginning and in the end
  readonly size: readonly [number, number];
  // Milliseconds that each one is seen. Shortened if the moment is over sooner
  readonly lasts: number;
  // Milliseconds during which they come. Missing = all at once
  readonly during?: number;
  // Milliseconds until the first one comes
  readonly wait?: number;
  // Shines instead of covering what is behind it
  readonly glows?: true;
  // Percent. Missing = 100
  readonly thick?: number;
  // Where it begins: at most so far from the middle, and so high above the ground
  readonly from?: readonly [number, number];
  // Begins exactly so far from the middle
  readonly ring?: true;
  // Away from the middle, upwards, in the direction of the blow, and down again, faster and faster
  readonly out?: number;
  readonly up?: number;
  readonly along?: number;
  readonly falls?: number;
  // Turns around the middle
  readonly turns?: number;
};
export type EffectDefs = Readonly<Partial<Record<EffectCue, readonly PuffDef[]>>>;

// What flies: how thick and how long
export type ShotDef = {
  readonly colour: Colour;
  readonly size: readonly [number, number];
  readonly glows?: true;
};

export type EffectsLook = {
  readonly cues: EffectDefs;
  // By unit id, instead of the usual ones
  readonly units?: Readonly<Record<string, EffectDefs>>;
  // By unit id. Missing = a bright bolt
  readonly shots?: Readonly<Record<string, ShotDef>>;
  // All the time, around squads that are poisoned or have a shield
  readonly poisoned?: readonly PuffDef[];
  readonly shielded?: readonly PuffDef[];
  // All the time, on each hex that burns
  readonly burning?: readonly PuffDef[];
  // All over the field, while mist lies there. In `from` 1 is the edge of the field
  readonly mist?: readonly PuffDef[];
  // All the time, by id of the obstacle
  readonly obstacles?: Readonly<Record<string, readonly PuffDef[]>>;
  // All the time, by id of the terrain
  readonly grounds?: Readonly<Record<string, readonly PuffDef[]>>;
};
