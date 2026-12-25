#!/usr/bin/env node
// sounds – makes the short sounds of a story from downloaded packs (docs/ASSETS.md): cuts silence, mixes layers, brings
// all to the same loudness, writes small mono MP3 files. Needs ffmpeg.
//
// Usage:   npm run sounds -- --from <folder with one folder per pack> [--to stories/arena/look/sounds]
// Output:  one line per file: length and size
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";
import { mixed, RATE } from "../lib/sound-mix.mjs";

const RPG = "80-CC0-RPG-SFX_0/";
const ONE = "100-CC0-SFX_0/";
const TWO = "sfx_100_v2/sfx100v2_";
const WOOD = "100-CC0-wood-metal-SFX/";
const BANG = "25-CC0-bang-sfx/";
const BREAK = "sfx_breaking_and_falling/bfh1_";
const SWISH = "swishes/swishes/swish-";

/**
 * File → layers. `at`: milliseconds, `gain`: 1 = as loud as the others, `speed`: below 1 is slower and deeper.
 * `cut`: milliseconds after which it fades.
 */
const RECIPES = {
  "step-1": [{ from: `${TWO}footstep_01.ogg` }],
  "step-2": [{ from: `${TWO}footstep_02.ogg` }],
  "step-3": [{ from: `${TWO}footstep_wood_03.ogg` }],
  "step-4": [{ from: `${TWO}footstep_wood_04.ogg` }],
  "swing-1": [{ from: `${SWISH}1.wav` }],
  "swing-2": [{ from: `${SWISH}5.wav` }],
  "swing-3": [{ from: `${SWISH}9.wav` }],
  // Steel, with something heavy below it
  "blade-1": [{ from: `${WOOD}metal_hit_04.ogg` }, { from: `${TWO}wood_hit_01.ogg`, gain: 0.6 }],
  "blade-2": [{ from: `${BREAK}metal_hit_03.ogg` }, { from: `${TWO}hit_01.ogg`, gain: 0.6 }],
  "blade-3": [{ from: `${WOOD}metal_hit_01.ogg` }, { from: `${TWO}wood_hit_02.ogg`, gain: 0.6 }],
  "blunt-1": [{ from: `${BREAK}hit_07.ogg` }, { from: `${TWO}wood_hit_01.ogg`, gain: 0.7 }],
  "blunt-2": [{ from: `${WOOD}wood_slam_02.ogg` }, { from: `${TWO}hit_01.ogg`, gain: 0.7 }],
  "block-1": [{ from: `${WOOD}metal_hit_02.ogg` }],
  "block-2": [{ from: `${BREAK}metal_hit_02.ogg` }],
  "bow-1": [
    { from: `${WOOD}wood_hit_06.ogg`, gain: 0.7 },
    { from: `${TWO}air_03.ogg`, at: 20 },
  ],
  "bow-2": [
    { from: `${WOOD}wood_hit_01.ogg`, gain: 0.6, speed: 1.2 },
    { from: `${TWO}air_03.ogg`, at: 20, speed: 1.15 },
  ],
  "throw-1": [{ from: `${SWISH}4.wav`, speed: 0.6 }],
  "gun-1": [{ from: `${BANG}shot_01.ogg` }],
  "gun-2": [{ from: `${BANG}shot_02.ogg` }, { from: `${BANG}bang_10.ogg`, gain: 0.5 }],
  "fire-1": [{ from: `${RPG}spell_fire_07.ogg` }],
  "fire-2": [{ from: `${RPG}spell_fire_01.ogg` }],
  "magic-1": [{ from: `${RPG}spell_01.ogg` }],
  "magic-2": [{ from: `${RPG}spell_02.ogg` }],
  "impact-1": [{ from: `${BREAK}hit_08.ogg` }, { from: `${TWO}wood_hit_03.ogg`, gain: 0.5 }],
  "impact-2": [{ from: `${TWO}hit_02.ogg` }],
  "impact-3": [{ from: `${BREAK}hit_06.ogg` }],
  "burst-1": [
    { from: `${BANG}cannon_02.ogg` },
    { from: `${BANG}bang_03.ogg`, gain: 0.8 },
    { from: `${BREAK}falling_04.ogg`, at: 180, gain: 0.35 },
  ],
  "burst-2": [
    { from: `${BANG}bang_01.ogg` },
    { from: `${BANG}bang_03.ogg`, gain: 0.8 },
    { from: `${BREAK}rock_falling_01.ogg`, at: 160, gain: 0.4 },
  ],
  "kick-1": [{ from: `${WOOD}wood_hit_07.ogg` }, { from: `${WOOD}wood_hit_04.ogg`, gain: 0.5 }],
  "roll-1": [
    { from: `${WOOD}wood_falling_05.ogg` },
    { from: `${WOOD}wood_falling_03.ogg`, at: 330, gain: 0.8 },
  ],
  "break-1": [{ from: `${WOOD}wood_breaking_01.ogg` }],
  "break-2": [
    { from: `${WOOD}wood_breaking_02.ogg` },
    { from: `${WOOD}wood_falling_06.ogg`, at: 120, gain: 0.5 },
  ],
  "push-1": [{ from: `${ONE}slam_02.ogg` }, { from: `${SWISH}4.wav`, gain: 0.5, speed: 0.7 }],
  "push-2": [{ from: `${ONE}slam_04.ogg` }, { from: `${SWISH}8.wav`, gain: 0.5, speed: 0.7 }],
  "pull-1": [{ from: `${RPG}chain_01.ogg` }, { from: `${RPG}chain_02.ogg`, at: 260, gain: 0.7 }],
  // Going down, and nothing after it
  "drop-1": [{ from: `${TWO}air_02.ogg`, speed: 0.7, cut: 1100 }],
  "fall-1": [{ from: `${ONE}slam_05.ogg` }, { from: `${BREAK}metal_falling_02.ogg`, at: 60, gain: 0.6 }],
  "fall-2": [{ from: `${ONE}slam_06.ogg` }, { from: `${WOOD}metal_falling_02.ogg`, at: 40, gain: 0.45 }],
  "bones-1": [
    { from: `${WOOD}wood_falling_01.ogg`, speed: 1.3 },
    { from: `${WOOD}wood_falling_06.ogg`, at: 90, gain: 0.7, speed: 1.3 },
  ],
  "growl-1": [{ from: `${RPG}creature_hurt_01.ogg` }, { from: `${ONE}slam_05.ogg`, at: 260, gain: 0.7 }],
  "growl-2": [{ from: `${RPG}creature_hurt_02.ogg` }, { from: `${ONE}slam_06.ogg`, at: 260, gain: 0.7 }],
  "heal-1": [{ from: `${RPG}item_gem_04.ogg` }, { from: `${ONE}bell_02.ogg`, at: 60, gain: 0.3 }],
  "shield-1": [
    { from: `${RPG}item_gem_01.ogg` },
    { from: `${WOOD}metal_hit_02.ogg`, at: 40, gain: 0.35, speed: 0.8 },
  ],
  "poison-1": [{ from: `${RPG}creature_slime_01.ogg` }],
  "poison-2": [{ from: `${RPG}creature_slime_02.ogg` }],
  "barrier-1": [
    { from: `${RPG}stones_01.ogg` },
    { from: `${ONE}slam_02.ogg`, at: 200, gain: 0.7, speed: 0.8 },
  ],
  "win-1": [
    { from: `${ONE}bell_01.ogg` },
    { from: `${ONE}bell_01.ogg`, at: 190, speed: 1.26 },
    { from: `${ONE}bell_01.ogg`, at: 380, speed: 1.5 },
    { from: `${ONE}gong_01.ogg`, at: 380, gain: 0.5 },
  ],
  "lose-1": [
    { from: `${ONE}gong_02.ogg`, speed: 0.8 },
    { from: `${ONE}gong_01.ogg`, at: 420, speed: 0.6 },
  ],
};

helpFrom(import.meta.url);
const { values } = parseArgs({
  options: { from: { type: "string" }, to: { type: "string", default: "stories/arena/look/sounds" } },
});
if (!values.from) fail("--from <folder> is missing: where the packs of docs/ASSETS.md are");
const to = resolve(repoRoot, values.to);
mkdirSync(to, { recursive: true });

const decoded = new Map();
const decode = (name) => {
  const path = join(resolve(values.from), name);
  if (!existsSync(path)) fail(`${path} is missing`);
  if (!decoded.has(name)) {
    const args = ["-v", "error", "-i", path, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"];
    const bytes = execFileSync("ffmpeg", args, { maxBuffer: 2 ** 28 });
    decoded.set(name, new Float32Array(new Uint8Array(bytes).buffer));
  }
  return decoded.get(name);
};
for (const [name, layers] of Object.entries(RECIPES)) {
  const sound = mixed(layers.map(({ from, ...layer }) => ({ ...layer, samples: decode(from) })));
  const file = join(to, `${name}.mp3`);
  const input = ["-f", "f32le", "-ac", "1", "-ar", String(RATE), "-i", "-"];
  // Without tags and dates, so that the same sources give the same file
  const output = ["-map_metadata", "-1", "-fflags", "+bitexact", "-c:a", "libmp3lame", "-q:a", "5", file];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...input, ...output], { input: Buffer.from(sound.buffer) });
  const length = Math.round((sound.length / RATE) * 1000);
  console.log(
    `${name.padEnd(10)} ${String(length).padStart(5)} ms ${(statSync(file).size / 1024).toFixed(1)} KB`,
  );
}
