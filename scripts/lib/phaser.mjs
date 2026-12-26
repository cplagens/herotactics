// Only the parts of Phaser that src/view/ uses, as a Vite plugin: `import Phaser from "phaser"` gets them instead of the
// whole package. Saves about 250 KB (gzip) of physics, tilemaps, sound, loaders and the like.
// The types still offer everything: whoever needs another part adds it here (test/scripts/phaser.test.mjs notices).
// Its own small build, so that `vite` (dev) and `vite build` run the same code.
import { join } from "node:path";
import { build } from "vite";
import { repoRoot } from "./cli.mjs";

const source = join(repoRoot, "node_modules/phaser/src");

/** Name below `Phaser` → file of the package. */
export const PARTS = {
  Game: "core/Game",
  Scene: "scene/Scene",
  Scale: "scale/index",
  "Scenes.Events": "scene/events/index",
  "Input.Events": "input/events/index",
  "Input.Keyboard.KeyCodes": "input/keyboard/keys/KeyCodes",
  "Math.Vector2": "math/Vector2",
  "Geom.Rectangle": "geom/rectangle/Rectangle",
  "GameObjects.GameObject": "gameobjects/GameObject",
  "GameObjects.Container": "gameobjects/container/Container",
  "GameObjects.Graphics": "gameobjects/graphics/Graphics",
  "GameObjects.Image": "gameobjects/image/Image",
};
/** Files that register themselves: `scene.add.<name>()`, and what every scene needs. */
export const FACTORIES = {
  container: "gameobjects/container/ContainerFactory",
  graphics: "gameobjects/graphics/GraphicsFactory",
  image: "gameobjects/image/ImageFactory",
  text: "gameobjects/text/TextFactory",
};
const PLUGINS = [
  // Phaser leaves out silently whatever is missing here (its plugins/DefaultPlugins.js, "CoreScene"), and shows nothing
  "events/EventEmitter",
  "gameobjects/GameObjectCreator",
  "gameobjects/GameObjectFactory",
  "scene/ScenePlugin",
  "gameobjects/DisplayList",
  "gameobjects/UpdateList",
  "cameras/2d/CameraManager",
  "input/InputPlugin",
  "input/keyboard/KeyboardPlugin",
];

const at = (file) => JSON.stringify(join(source, `${file}.js`));

/** The program that puts the parts together. */
export function slimEntry() {
  const names = Object.keys(PARTS);
  // "Input.Keyboard.KeyCodes" → "Input", "Input.Keyboard"
  const above = (name) => name.split(".").map((_, depth, all) => all.slice(0, depth).join("."));
  const groups = [...new Set(names.flatMap(above))].filter(Boolean);
  return [
    `import constants from ${at("const")};`,
    ...names.map((name, index) => `import part${index} from ${at(PARTS[name])};`),
    ...[...Object.values(FACTORIES), ...PLUGINS].map((file) => `import ${at(file)};`),
    "const Phaser = { ...constants };",
    ...groups.map((group) => `Phaser.${group} = {};`),
    ...names.map((name, index) => `Phaser.${name} = part${index};`),
    "export default Phaser;",
  ].join("\n");
}

// Phaser asks for these with `typeof`, which its own build replaces. The debugger is a package we do not have
const switches = {
  name: "herotactics-phaser-switches",
  transform: (code, id) =>
    id.startsWith(source)
      ? code
          .replaceAll(/typeof (?:CANVAS|WEBGL)_RENDERER/g, "true")
          .replaceAll(/typeof (?:WEBGL_DEBUG|FEATURE_SOUND|PLUGIN_\w+)/g, "false")
      : null,
};

const ENTRY = "\0phaser-entry";

async function bundle() {
  const { output } = await build({
    configFile: false,
    root: repoRoot,
    logLevel: "error",
    // Nothing from public/: only the code is wanted
    publicDir: false,
    plugins: [
      switches,
      {
        name: "herotactics-phaser-entry",
        resolveId: (id) => (id === ENTRY ? id : null),
        load: (id) => (id === ENTRY ? slimEntry() : null),
      },
    ],
    build: {
      write: false,
      minify: false,
      target: "es2023",
      rolldownOptions: { input: ENTRY, preserveEntrySignatures: "strict" },
    },
  });
  return output[0].code;
}

export function phaserPlugin() {
  const id = "\0phaser";
  let bundled = null;
  return {
    name: "herotactics-phaser",
    enforce: "pre",
    // Dev would otherwise prepare the whole package
    config: () => ({ optimizeDeps: { exclude: ["phaser"] } }),
    resolveId: (wanted) => (wanted === "phaser" ? id : null),
    load(wanted) {
      if (wanted !== id) return null;
      bundled ??= bundle();
      return bundled;
    },
  };
}
