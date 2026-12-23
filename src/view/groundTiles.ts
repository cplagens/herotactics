// The ground of a large map, baked into pictures: drawing more than a thousand hexes anew 60 times a second would be
// too much for a phone. Only tiles on which something has changed are drawn again.
import type Phaser from "phaser";
import { type HexKey, hexKey } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { Theme } from "../story/types.ts";
import { canvasInk, drawGround } from "./ground.ts";
import { HEX_SIZE, hexCentre, LEVEL, SLAB } from "./hexLayout.ts";

/** Edge of a tile in units of the map. */
const SIZE = 512;
/** Lines are a little wider than the hexes they belong to. */
const EDGE = 2;

type Tile = {
  readonly texture: Phaser.Textures.CanvasTexture;
  readonly context: CanvasRenderingContext2D;
  /** What is on it. */
  drawn: string;
};

let count = 0;

export class GroundTiles {
  private readonly scene: Phaser.Scene;
  private readonly theme: Theme;
  private readonly scale: number;
  private readonly layer: Phaser.GameObjects.Container;
  private readonly tiles = new Map<string, Tile>();
  /** Known, but not in sight. */
  faded: ReadonlySet<HexKey> = new Set();

  /** `scale`: canvas pixels per unit of the map. */
  constructor(scene: Phaser.Scene, theme: Theme, scale: number) {
    this.scene = scene;
    this.theme = theme;
    this.scale = scale;
    this.layer = scene.add.container();
  }

  draw(fields: FieldMap, angle: number): void {
    const parts = new Map<string, Field[]>();
    for (const field of fields.values()) {
      for (const place of placesOf(field, angle)) {
        const part = parts.get(place);
        if (part) part.push(field);
        else parts.set(place, [field]);
      }
    }
    for (const place of [...this.tiles.keys(), ...parts.keys()]) {
      const part = parts.get(place) ?? [];
      const content = part
        .map(({ hex, terrain, height }) => {
          const key = hexKey(hex);
          return `${key}${terrain}${height}${this.faded.has(key) ? "-" : ""}`;
        })
        .join(" ");
      const tile = this.tiles.get(place) ?? this.create(place);
      const wanted = `${angle} ${content}`;
      if (tile.drawn === wanted) continue;
      tile.drawn = wanted;
      this.paint(tile, place, part, fields, angle);
    }
  }

  private create(place: string): Tile {
    const [column = 0, row = 0] = place.split(",").map(Number);
    const canvas = document.createElement("canvas");
    // One pixel more on each side: otherwise a gap shows between two tiles
    canvas.width = canvas.height = Math.ceil(SIZE * this.scale) + 1;
    const context = canvas.getContext("2d");
    const key = `ground-${count++}`;
    const texture = this.scene.textures.addCanvas(key, canvas);
    if (!context || !texture) throw new Error("No canvas to draw the ground on");
    this.scene.events.once("shutdown", () => texture.destroy());
    const image = this.scene.add.image(column * SIZE, row * SIZE, key);
    this.layer.add(image.setOrigin(0).setScale(1 / this.scale));
    const tile = { texture, context, drawn: "" };
    this.tiles.set(place, tile);
    return tile;
  }

  private paint(
    { texture, context }: Tile,
    place: string,
    fields: readonly Field[],
    all: FieldMap,
    angle: number,
  ): void {
    const [column = 0, row = 0] = place.split(",").map(Number);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const { scale } = this;
    context.setTransform(scale, 0, 0, scale, -column * SIZE * scale, -row * SIZE * scale);
    context.lineJoin = "round";
    drawGround(canvasInk(context), fields, all, this.theme, angle, ({ hex }) => this.faded.has(hexKey(hex)));
    texture.refresh();
  }
}

/** The tiles a column of ground lies on. */
function placesOf({ hex, height }: Field, angle: number): string[] {
  const { x, y } = hexCentre(hex, height, angle);
  const far = HEX_SIZE + EDGE;
  const [left, right] = [x - far, x + far].map((at) => Math.floor(at / SIZE)) as [number, number];
  const [top, bottom] = [y - far, y + far + height * LEVEL + SLAB].map((at) => Math.floor(at / SIZE)) as [
    number,
    number,
  ];
  const places: string[] = [];
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) places.push(`${column},${row}`);
  }
  return places;
}
