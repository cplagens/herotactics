// Starts Phaser inside an HTML element. The only file that main.ts needs from this layer.
import Phaser from "phaser";
import type { Hex } from "../core/hex.ts";
import { type Field, readMap } from "../core/map.ts";
import type { MapDef, Theme } from "../story/types.ts";
import { type BattlePicture, BattleScene, type BattleSceneOptions } from "./BattleScene.ts";
import type { HexScene } from "./HexScene.ts";
import { MapScene } from "./MapScene.ts";
import { type Piece, type WorldPicture, WorldScene, type WorldSceneOptions } from "./WorldScene.ts";

export type MapViewOptions = {
  /** Needs a size from CSS; the map follows it. */
  readonly parent: HTMLElement;
  readonly map: MapDef;
  readonly theme: Theme;
  readonly onPick: (field: Field | null) => void;
};

export type BattleViewOptions = Omit<BattleSceneOptions, "pixelRatio"> & { readonly parent: HTMLElement };
export { portraitOf } from "./figures/draw.ts";
export type { BattlePicture, Piece, WorldPicture };
export type MapView = {
  /** Turns by steps of 60°, clockwise if positive. */
  readonly turn: (steps: number) => void;
  readonly close: () => void;
};
export type BattleView = MapView & { readonly show: (picture: BattlePicture) => void };

export type WorldViewOptions = Omit<WorldSceneOptions, "pixelRatio"> & { readonly parent: HTMLElement };
export type WorldView = MapView & {
  readonly show: (picture: WorldPicture) => void;
  /** Resolves once the piece has arrived. */
  readonly walk: (id: string, path: readonly Hex[], speed: number) => Promise<void>;
  /** Ends a walk at once. */
  readonly hurry: () => void;
  /** Moves the map to a hex, unless it is well in sight. */
  readonly focus: (hex: Hex) => void;
};

/** Phones report up to 4. More than 2 costs a lot of pixels that nobody sees. */
const MAX_PIXEL_RATIO = 2;

export function showMap({ parent, map, theme, onPick }: MapViewOptions): MapView {
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let scene: HexScene | null = null;
  const close = startGame(parent, theme, (pixelRatio) => {
    scene = new MapScene({ fields: readMap(map), theme, pixelRatio, still, onPick });
    return scene;
  });
  return { turn: (steps) => scene?.turn(steps), close };
}

/** Shows a battlefield. `show` changes what is on it. */
export function showBattle({ parent, ...options }: BattleViewOptions): BattleView {
  let scene: BattleScene | null = null;
  const close = startGame(parent, options.theme, (pixelRatio) => {
    scene = new BattleScene({ ...options, pixelRatio });
    return scene;
  });
  return { show: (picture) => scene?.present(picture), turn: (steps) => scene?.turn(steps), close };
}

/** Shows the world map. */
export function showWorld({ parent, ...options }: WorldViewOptions): WorldView {
  let scene: WorldScene | null = null;
  const close = startGame(parent, options.theme, (pixelRatio) => {
    scene = new WorldScene({ ...options, pixelRatio });
    return scene;
  });
  return {
    show: (picture) => scene?.present(picture),
    walk: (id, path, speed) => scene?.walkAlong(id, path, speed) ?? Promise.resolve(),
    hurry: () => scene?.hurry(),
    focus: (hex) => scene?.focus(hex),
    turn: (steps) => scene?.turn(steps),
    close,
  };
}

function startGame(
  parent: HTMLElement,
  theme: Theme,
  sceneFor: (pixelRatio: number) => HexScene,
): () => void {
  // Phaser's own RESIZE mode draws in CSS pixels, which is blurred on a sharp display. So: a canvas in device
  // pixels, scaled down by CSS.
  const pixelRatio = Math.min(MAX_PIXEL_RATIO, Math.max(1, window.devicePixelRatio));
  const size = () => ({
    width: Math.max(1, parent.clientWidth) * pixelRatio,
    height: Math.max(1, parent.clientHeight) * pixelRatio,
  });
  const scene = sceneFor(pixelRatio);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: theme.colours.background,
    banner: false,
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / pixelRatio, ...size() },
    // Two fingers for pinching
    input: { activePointers: 2 },
    scene,
  });
  const observer = new ResizeObserver(() => {
    const { width, height } = size();
    if (game.isBooted) game.scale.resize(width, height);
  });
  observer.observe(parent);
  // Phaser listens to the whole window: what the map has used must not move it as well
  const onKey = (event: KeyboardEvent) => {
    if (event.target !== parent || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!scene.press(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  parent.addEventListener("keydown", onKey);
  return () => {
    parent.removeEventListener("keydown", onKey);
    observer.disconnect();
    game.destroy(true);
  };
}
