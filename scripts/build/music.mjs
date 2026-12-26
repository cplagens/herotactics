#!/usr/bin/env node
// music – makes the music of a story from finished pieces (docs/ASSETS.md): cuts the silence at both ends, brings all to the
// same loudness, writes small stereo MP3 files without tags. File names stay. Needs ffmpeg.
//
// Usage:   npm run music -- --from <folder with .mp3, .ogg, .flac or .wav> [--to stories/arena/look/music]
// Output:  one line per file: length, change of loudness, size
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

/** LUFS. Leaves room for the peaks of pieces that swing a lot. */
const LOUDNESS = -18;
const PEAK = -1.5;
const SILENCE = "-60dB";
const RATE = "44100";

helpFrom(import.meta.url);
const { values } = parseArgs({
  options: { from: { type: "string" }, to: { type: "string", default: "stories/arena/look/music" } },
});
if (!values.from) fail("--from <folder> is missing: where the pieces are");
const from = resolve(values.from);
const to = resolve(repoRoot, values.to);
if (from === to) fail("--from and --to are the same folder: it would write over what it reads");
mkdirSync(to, { recursive: true });

function ffmpeg(args) {
  const { status, stderr, error } = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-y", ...args], {
    encoding: "utf8",
  });
  if (error) fail(`ffmpeg: ${error.message}`);
  if (status !== 0) fail(stderr.trim().split("\n").slice(-3).join("\n"));
  return stderr;
}

const edge = `silenceremove=start_periods=1:start_threshold=${SILENCE}`;
const cut = `${edge},areverse,${edge},areverse`;
const pieces = readdirSync(from).filter((name) => /\.(?:mp3|ogg|flac|wav)$/.test(name));
if (pieces.length === 0) fail(`${from} has no pieces`);
for (const name of pieces.sort()) {
  const input = ["-i", join(from, name), "-vn"];
  const heard = ffmpeg([...input, "-af", `${cut},ebur128=peak=true`, "-f", "null", "-"]);
  const last = (pattern) => Number([...heard.matchAll(pattern)].at(-1)?.[1]);
  // One gain for the whole piece: quiet passages stay quiet
  const gain = Math.min(LOUDNESS - last(/I:\s+(-?[\d.]+) LUFS/g), PEAK - last(/Peak:\s+(-?[\d.]+) dBFS/g));
  if (!Number.isFinite(gain)) fail(`${name}: could not measure how loud it is`);
  const file = join(to, `${basename(name, extname(name))}.mp3`);
  // Without tags and dates, so that the same piece gives the same file
  const plain = ["-map_metadata", "-1", "-fflags", "+bitexact", "-ar", RATE, "-ac", "2"];
  const coded = ["-c:a", "libmp3lame", "-b:a", "112k"];
  ffmpeg([...input, "-af", `${cut},volume=${gain.toFixed(2)}dB`, ...plain, ...coded, file]);
  const { size } = statSync(file);
  const seconds = (size * 8) / 112_000;
  console.log(
    `${name.padEnd(20)} ${seconds.toFixed(1).padStart(6)} s ${gain.toFixed(1).padStart(6)} dB ${(size / 1024).toFixed(0).padStart(5)} KB`,
  );
}
