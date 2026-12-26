// Story packs from TypeScript to the files the app loads (ARCHITECTURE §7.1), as a Vite plugin:
// `vite build` writes dist/stories/, `vite` (dev) serves the same paths freshly built.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { repoRoot } from "./cli.mjs";
import { RESTING, WORLDS } from "./modes.mjs";

export const storiesRoot = join(repoRoot, "stories");
export const fixturesRoot = join(repoRoot, "test/fixtures/stories");

const importWithNode = (file) => import(pathToFileURL(file).href);

// Folders of all packs below `root`
export function packDirs(root) {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, "story.ts")))
    .map((entry) => join(root, entry.name))
    .sort();
}

/** Those of the built game. */
export const shippedDirs = () => packDirs(storiesRoot).filter((dir) => !RESTING.includes(basename(dir)));

export async function readPack(dir, importModule = importWithNode) {
  const pack = (await importModule(join(dir, "story.ts"))).default;
  // A function or `undefined` would silently vanish in JSON
  if (!isDeepStrictEqual(JSON.parse(JSON.stringify(pack)), pack)) {
    throw new Error(`${dir}: a pack is data only, something in it does not survive JSON`);
  }
  return pack;
}

/** Every file that the sounds of a pack name, once. */
export const soundFiles = (sounds) => [
  ...new Set(
    [sounds?.cues ?? {}, ...Object.values(sounds?.units ?? {})].flatMap((defs) =>
      Object.values(defs).flatMap(({ files }) => files),
    ),
  ),
];

export const musicFiles = (music) => Object.values(music ?? {}).map(({ file }) => file);

/** What the game gets to see of a pack: without a mode, nothing leads to it. */
const shipped = (pack) => (WORLDS ? pack : { ...pack, worlds: [], recipes: [] });

// Map: path below stories/ → content. The hash covers story.json and all files.
export async function buildStories(dirs, importModule) {
  const files = new Map();
  const index = [];
  for (const dir of dirs) {
    const pack = shipped(await readPack(dir, importModule));
    const own = new Map([["story.json", Buffer.from(JSON.stringify(pack))]]);
    const { assets, models, sounds, music } = pack.look;
    const kits = models ? [models.kit] : [];
    for (const file of [...Object.values(assets), ...kits, ...soundFiles(sounds), ...musicFiles(music)]) {
      if (isAbsolute(file) || normalize(file).startsWith(".."))
        throw new Error(`${dir}: ${file} is outside look/`);
      own.set(`look/${file}`, readFileSync(join(dir, "look", file)));
    }
    const hash = createHash("sha256");
    for (const [name, content] of own) hash.update(`${name}\0${content.length}\0`).update(content);
    const path = `${pack.id}/${hash.digest("hex").slice(0, 12)}`;
    for (const [name, content] of own) files.set(`${path}/${name}`, content);
    const byLanguage = (key) =>
      Object.fromEntries(Object.entries(pack.texts).map(([language, texts]) => [language, texts[key]]));
    const { font, colours } = pack.look.theme;
    index.push({
      id: pack.id,
      version: pack.version,
      name: byLanguage("story.name"),
      intro: byLanguage("story.intro"),
      theme: { font, colours },
      path,
    });
  }
  files.set("index.json", Buffer.from(JSON.stringify(index)));
  return files;
}

const TYPES = {
  json: "application/json",
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  mp3: "audio/mpeg",
};

export function storiesPlugin() {
  return {
    name: "herotactics-stories",
    async generateBundle() {
      for (const [path, source] of await buildStories(shippedDirs())) {
        this.emitFile({ type: "asset", fileName: `stories/${path}`, source });
      }
    },
    configureServer(server) {
      server.middlewares.use("/stories", async (request, response, next) => {
        try {
          // The resting ones and the fixture story too, to compare the looks. Through Vite, so that edits show up after a reload.
          const dirs = [...packDirs(storiesRoot), ...packDirs(fixturesRoot)];
          const files = await buildStories(dirs, (file) => server.ssrLoadModule(file));
          const path = decodeURIComponent(request.url.split("?")[0].slice(1));
          const content = files.get(path);
          if (!content) return next();
          response.setHeader("Content-Type", TYPES[path.split(".").pop()] ?? "application/octet-stream");
          response.end(content);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
