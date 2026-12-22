// Starts Phaser inside an HTML element. The only file that main.ts needs from this layer.
import Phaser from "phaser";
import { type Field, readMap } from "../core/map.ts";
import type { MapDef, Theme } from "../story/types.ts";
import { MapScene } from "./MapScene.ts";

export type MapViewOptions = {
  /** Needs a size from CSS; the map follows it. */
  readonly parent: HTMLElement;
  readonly map: MapDef;
  readonly theme: Theme;
  readonly onPick: (field: Field | null) => void;
};

/** Phones report up to 4. More than 2 costs a lot of pixels that nobody sees. */
const MAX_PIXEL_RATIO = 2;

/** Shows the map. Returns the function that removes it again. */
export function showMap({ parent, map, theme, onPick }: MapViewOptions): () => void {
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
    scene: new MapScene({ fields: readMap(map), theme, pixelRatio, onPick }),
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
