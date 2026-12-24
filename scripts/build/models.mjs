#!/usr/bin/env node
// models – packs parts of figures and things into one small file for a story, from the free KayKit packs (CC0, see
// docs/ASSETS.md). All their characters share one skeleton, so parts of different ones can be combined freely. Textures
// become colours of the corners: nothing but one file to load, and a story can change every colour.
//
// Usage:   npm run models -- --from <folder> [--story arena] [--colours]
//          <folder> contains the unpacked repositories KayKit-Character-Pack-Adventures-1.0,
//          KayKit-Character-Pack-Skeletons-1.0 and KayKit-Dungeon-Remastered-1.0 of github.com/KayKit-Game-Assets
// Output:  stories/<story>/look/kit.bin. With --colours: nothing, but lists the main colours of each part
import { readdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";
import { readGltf } from "../lib/glb.mjs";
import { mainColours, packKit, readCharacter, readThing } from "../lib/kit.mjs";

// Which movements are packed. Another one costs about 6 KB
const CLIPS = [
  ...["Idle", "Unarmed_Idle", "2H_Melee_Idle", "Running_A", "Walking_A"],
  ...["1H_Melee_Attack_Chop", "1H_Melee_Attack_Slice_Diagonal", "1H_Melee_Attack_Stab"],
  ...["2H_Melee_Attack_Chop", "2H_Melee_Attack_Slice", "2H_Melee_Attack_Spin"],
  ...["Dualwield_Melee_Attack_Slice", "Unarmed_Melee_Attack_Kick", "Unarmed_Melee_Attack_Punch_A"],
  ...["1H_Ranged_Shoot", "2H_Ranged_Shoot", "Throw", "Spellcast_Shoot", "Spellcast_Raise", "Block_Attack"],
  ...["Hit_A", "Death_A", "Death_B", "Cheer", "Blocking", "Lie_Idle"],
];
/** From the skeletons, whose weapons are files of their own. Shields belong into the left hand. */
const HELD = [
  ...["Skeleton_Axe", "Skeleton_Blade", "Skeleton_Crossbow", "Skeleton_Staff"],
  ...["Skeleton_Shield_Large_A", "Skeleton_Shield_Small_A"],
];
const THINGS = [
  ...["barrel_small", "barrel_large", "keg", "box_small", "box_large", "crates_stacked", "box_stacked"],
  ...[
    "barrier",
    "barrier_half",
    "barrier_column",
    "wall_half",
    "pillar",
    "column",
    "rubble_half",
    "rubble_large",
  ],
  ...["torch_lit", "chest_gold", "banner_red", "banner_blue"],
];

helpFrom(import.meta.url);
const { values } = parseArgs({
  options: {
    from: { type: "string" },
    story: { type: "string", default: "arena" },
    colours: { type: "boolean", default: false },
  },
});
if (!values.from) fail("--from <folder> is missing, see --help");
const files = readdirSync(resolve(values.from), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:glb|gltf)$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name))
  .sort();
const nameOf = (file) => basename(file).replace(/(?:\.gltf)?\.(?:glb|gltf)$/, "");
const fileOf = (name) =>
  files.find((file) => nameOf(file) === name) ?? fail(`${name} is not in ${values.from}`);

const characters = ["Knight", "Barbarian", "Mage", "Rogue", "Rogue_Hooded"];
const skeletons = ["Skeleton_Warrior", "Skeleton_Mage", "Skeleton_Minion", "Skeleton_Rogue"];
const kit = { bones: [], parts: new Map(), clips: new Map(), things: new Map() };
for (const name of [...characters, ...skeletons]) readCharacter(kit, readGltf(fileOf(name)), CLIPS);
for (const name of HELD) {
  const bone = name.includes("Shield") ? "handslot.l" : "handslot.r";
  kit.parts.set(name, readThing(readGltf(fileOf(name)), kit, bone));
}
for (const name of THINGS) kit.things.set(name, readThing(readGltf(fileOf(name))));

if (values.colours) {
  for (const [name, part] of [...kit.parts, ...kit.things])
    console.log(`${name}: ${mainColours(part).join(" ")}`);
} else {
  const out = join(repoRoot, "stories", values.story, "look/kit.bin");
  const bytes = packKit(kit);
  writeFileSync(out, bytes);
  const count = `${kit.parts.size} parts, ${kit.things.size} things, ${kit.clips.size} clips`;
  console.log(`✓ ${out}: ${count}, ${Math.round(bytes.length / 1024)} KB`);
}
