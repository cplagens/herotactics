// One piece for each faction: in the camp one's own, in battle that of the enemy first. Made by `npm run music`,
// sources: docs/ASSETS.md
import type { MusicLook } from "../../../src/story/sound.ts";

export const music = {
  humans: { file: "music/humans.mp3" },
  orcs: { file: "music/orcs.mp3" },
  darkelves: { file: "music/darkelves.mp3" },
  demons: { file: "music/demons.mp3" },
  dwarves: { file: "music/dwarves.mp3" },
  necromancers: { file: "music/necromancers.mp3" },
} satisfies MusicLook;
