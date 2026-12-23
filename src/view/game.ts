// Starts Phaser inside an HTML element. The only file that main.ts needs from this layer.
import Phaser from "phaser";
import { type Field, readMap } from "../core/map.ts";
import type { MapDef, Theme } from "../story/types.ts";
import { type BattlePicture, BattleScene, type BattleSceneOptions } from "./BattleScene.ts";
import { MapScene } from "./MapScene.ts";

export type MapViewOptions = {
  /** Needs a size from CSS; the map follows it. */
  readonly parent: HTMLElement;
  readonly map: MapDef;
  readonly theme: Theme;
  readonly onPick: (field: Field | null) => void;
};

export type BattleViewOptions = Omit<BattleSceneOptions, "pixelRatio"> & { readonly parent: HTMLElement };
export type { BattlePicture };
export type BattleView = { readonly show: (picture: BattlePicture) => void; readonly close: () => void };

/** Phones report up to 4. More than 2 costs a lot of pixels that nobody sees. */
const MAX_PIXEL_RATIO = 2;

/** Shows the map. Returns the function that removes it again. */
export function showMap({ parent, map, theme, onPick }: MapViewOptions): () => void {
  return startGame(
    parent,
    theme,
    (pixelRatio) => new MapScene({ fields: readMap(map), theme, pixelRatio, onPick }),
  );
}

/** Shows a battlefield. `show` changes what is on it. */
export function showBattle({ parent, ...options }: BattleViewOptions): BattleView {
  let scene: BattleScene | null = null;
  const close = startGame(parent, options.theme, (pixelRatio) => {
    scene = new BattleScene({ ...options, pixelRatio });
    return scene;
  });
  return { show: (picture) => scene?.present(picture), close };
}

function startGame(
  parent: HTMLElement,
  theme: Theme,
  sceneFor: (pixelRatio: number) => Phaser.Scene,
): () => void {
  // Phaser's own RESIZE mode draws in CSS pixels, which is blurred on a sharp display. So: a canvas in device
  // pixels, scaled down by CSS.
  const pixelRatio = Math.min(MAX_PIXEL_RATIO, Math.max(1, window.devicePixelRatio));
  const size = () => ({
    width: Math.max(1, parent.clientWidth) * pixelRatio,
    height: Math.max(1, parent.clientHeight) * pixelRatio,
  });
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: theme.colours.background,
    banner: false,
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / pixelRatio, ...size() },
    // Two fingers for pinching
    input: { activePointers: 2 },
    scene: sceneFor(pixelRatio),
  });
  const observer = new ResizeObserver(() => {
    const { width, height } = size();
    if (game.isBooted) game.scale.resize(width, height);
  });
  observer.observe(parent);
  return () => {
    observer.disconnect();
    game.destroy(true);
  };
}
