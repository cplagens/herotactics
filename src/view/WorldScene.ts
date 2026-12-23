// The world map: ground with fog, borders, places and heroes as figures, and the way a hero is about to take. Shows
// what it is given and reports hexes; what a tap means is decided outside.
import type Phaser from "phaser";
import type { Hex, HexKey } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { FigureDef } from "../story/figure.ts";
import type { Colour } from "../story/types.ts";
import { along } from "./beats.ts";
import { FigureImage } from "./figures/FigureImage.ts";
import { headingTo } from "./figures/facing.ts";
import type { Build } from "./figures/size.ts";
import { GroundTiles } from "./groundTiles.ts";
import { type CarryHandlers, type Ground, HexScene, type HexSceneOptions } from "./HexScene.ts";
import { rimOf, type Spot, spotOf } from "./hexLayout.ts";
import { toNumber, vectors } from "./paint.ts";
import { TurnMarker } from "./turnMarker.ts";

/** A hero, a city, or whatever else stands on a hex. */
export type Piece = {
  readonly id: string;
  readonly hex: Hex;
  /** Without one there are the letters. */
  readonly figure: FigureDef | null;
  readonly letters: string;
  readonly build: Build;
  readonly colour: Colour;
  /** Heroes stand on a base and in front of the place they are in. */
  readonly walks: boolean;
  /** Something short beside it. */
  readonly badge: string | null;
};

export type WorldPicture = {
  readonly fields: FieldMap;
  /** Known, but not in sight. */
  readonly faded: ReadonlySet<HexKey>;
  readonly borders: readonly { readonly colour: Colour; readonly hexes: readonly Hex[] }[];
  /** How far the ground is going to change, null = not shown. */
  readonly coast: { readonly colour: Colour; readonly hexes: readonly Hex[] } | null;
  readonly pieces: readonly Piece[];
  /** Whose turn it is to walk, null while others play. */
  readonly active: string | null;
  /** Where they can still get to today. */
  readonly reach: readonly Hex[];
  readonly chosen: Hex | null;
  /** `today`: how many of the hexes are reached today, the start included. */
  readonly way: { readonly hexes: readonly Hex[]; readonly today: number } | null;
};

export type WorldSceneOptions = Omit<HexSceneOptions, "fields" | "still"> &
  CarryHandlers & {
    /** Whether the player wants no animation right now. */
    readonly calm: () => boolean;
    readonly picture: WorldPicture;
    readonly start: Hex;
    readonly onTap: (hex: Hex | null) => void;
    /** By key: only asks about the hex. */
    readonly onAim: (hex: Hex | null) => void;
  };

type Graphics = Phaser.GameObjects.Graphics;
type Shown = {
  readonly body: Phaser.GameObjects.Container;
  readonly image: FigureImage | null;
  piece: Piece;
  heading: number;
};
type Walk = {
  readonly id: string;
  readonly spots: readonly Spot[];
  readonly duration: number;
  readonly done: () => void;
  time: number;
};

/** Milliseconds for each hex at normal speed. */
const PER_STEP = 170;
/** Places turn their best side to the player. */
const LOOK = { walks: 0.6, stands: 1.5 };

export class WorldScene extends HexScene {
  private readonly options: WorldSceneOptions;
  private picture: WorldPicture;
  private tiles: GroundTiles | null = null;
  private lines: Graphics | null = null;
  private marker: TurnMarker | null = null;
  private layer: Phaser.GameObjects.Container | null = null;
  private readonly shown = new Map<string, Shown>();
  private walk: Walk | null = null;
  private moved = new Map<string, Spot>();

  constructor(options: WorldSceneOptions) {
    // Turning a map of this size smoothly would mean drawing all of it for every picture
    super("world", { ...options, fields: options.picture.fields, still: () => true });
    this.options = options;
    this.picture = options.picture;
  }

  override create(): void {
    super.create();
    this.marker = new TurnMarker(this, this.theme);
    this.lines = this.add.graphics();
    this.layer = this.add.container();
    this.marker.raise();
    this.drawPieces();
    this.drawWay();
    this.lookAt(this.options.start, true, 1);
  }

  /** `still` is only about turning here. */
  protected override calm(): boolean {
    return this.options.calm();
  }

  protected override faded(): ReadonlySet<HexKey> {
    return this.picture.faded;
  }

  protected override createGround(): Ground {
    const tiles = new GroundTiles(this, this.theme, this.pixelRatio);
    tiles.faded = this.picture.faded;
    this.tiles = tiles;
    return tiles;
  }

  override update(time: number, delta: number): void {
    super.update(time, delta);
    this.walkOn(delta);
    const { pieces, active } = this.picture;
    const hero = this.walk ? undefined : pieces.find(({ id }) => id === active);
    const at = hero && {
      middle: this.centreOf(hero.hex),
      corners: (scale: number) => this.cornersOf(hero.hex, scale),
    };
    this.marker?.show(at ?? null, this.options.calm(), delta);
  }

  protected override carry(): CarryHandlers {
    return this.options;
  }

  /** May come before Phaser has started: `create` then draws the latest picture. */
  present(picture: WorldPicture): void {
    const before = this.picture;
    this.picture = picture;
    const { tiles } = this;
    if (tiles && (picture.fields !== before.fields || picture.faded !== before.faded)) {
      tiles.faded = picture.faded;
      if (picture.fields !== before.fields) this.changeFields(picture.fields);
      else this.drawFields();
    }
    this.drawMarks();
    this.drawPieces();
    this.drawWay();
  }

  /** Lets a piece walk. `speed`: 0 = it is there at once. Afterwards the next picture has the last word. */
  walkAlong(id: string, path: readonly Hex[], speed: number): Promise<void> {
    if (speed === 0 || !this.layer) return Promise.resolve();
    const spots = path.map((hex) => spotOf(hex, this.heightOf(hex)));
    const duration = (PER_STEP * (path.length - 1)) / speed;
    return new Promise((done) => {
      this.walk = { id, spots, duration, done, time: 0 };
    });
  }

  /** The hero arrives at once. */
  hurry(): void {
    if (this.walk) this.walk.time = this.walk.duration;
  }

  focus(hex: Hex): void {
    if (this.layer) this.lookAt(hex, false);
  }

  protected override redraw(): void {
    super.redraw();
    this.drawPieces();
    this.drawWay();
  }

  protected override tapped(field: Field | null): void {
    this.options.onTap(field?.hex ?? null);
  }

  protected override cursor(): Hex | null {
    const { chosen, pieces, active } = this.picture;
    return chosen ?? pieces.find(({ id }) => id === active)?.hex ?? null;
  }

  protected override aimed(field: Field | null): void {
    this.options.onAim(field?.hex ?? null);
  }

  protected override paintMarks(marks: Graphics): void {
    const { borders, coast, reach, chosen } = this.picture;
    const { surface, accent } = this.theme.colours;
    for (const { colour, hexes } of borders) this.rim(marks, hexes, 4, colour, 0.9);
    if (coast) {
      this.rim(marks, coast.hexes, 7, surface, 0.8);
      this.rim(marks, coast.hexes, 4, coast.colour, 1);
    }
    if (reach.length > 0) {
      this.rim(marks, reach, 5, surface, 0.9);
      this.rim(marks, reach, 2, accent, 0.9);
    }
    if (chosen) this.outline(marks, chosen);
  }

  private rim(marks: Graphics, hexes: readonly Hex[], width: number, colour: Colour, alpha: number): void {
    marks.lineStyle(width, toNumber(colour), alpha);
    for (const { hex, edge } of rimOf(hexes)) {
      const corners = this.cornersOf(hex, 0.95);
      const [from, to] = [corners[edge], corners[(edge + 1) % 6]];
      if (from && to) marks.lineBetween(from.x, from.y, to.x, to.y);
    }
  }

  private drawPieces(): void {
    const { layer } = this;
    if (!layer) return;
    const { pieces } = this.picture;
    for (const [id, { body }] of this.shown) {
      if (pieces.some((piece) => piece.id === id)) continue;
      body.destroy(true);
      this.shown.delete(id);
    }
    for (const piece of pieces) {
      let shown = this.shown.get(piece.id);
      const heading = shown?.heading ?? (piece.walks ? LOOK.walks : LOOK.stands);
      if (shown && (shown.piece.badge !== piece.badge || shown.piece.colour !== piece.colour)) {
        shown.body.destroy(true);
        shown = undefined;
      }
      if (!shown) {
        shown = this.build(piece, heading);
        layer.add(shown.body);
        this.shown.set(piece.id, shown);
      }
      shown.piece = piece;
      this.place(shown, this.moved.get(piece.id) ?? spotOf(piece.hex, this.heightOf(piece.hex)));
      this.pose(shown, 0);
    }
    this.sortPieces();
  }

  private build(piece: Piece, heading: number): Shown {
    const { colours, font } = this.theme;
    const body = this.add.container();
    const graphics = this.add.graphics();
    graphics.fillStyle(toNumber(colours.text), 0.28).fillEllipse(0, 0, 46, 32);
    body.add(graphics);
    const image = piece.figure ? new FigureImage(this, this.pixelRatio * 1.25) : null;
    const style = {
      fontFamily: font,
      fontSize: "14px",
      fontStyle: "bold",
      resolution: this.pixelRatio * 1.5,
    };
    if (image) body.add(image.image);
    else {
      graphics.fillStyle(toNumber(colours.text), 1).fillCircle(0, -12, 18);
      graphics.fillStyle(toNumber(piece.colour), 1).fillCircle(0, -12, 17);
      graphics.fillStyle(toNumber(colours.surface), 1).fillCircle(0, -12, 13);
      body.add(this.add.text(0, -12, piece.letters, { ...style, color: colours.text }).setOrigin(0.5));
    }
    if (piece.badge) {
      const text = this.add.text(18, 8, piece.badge, { ...style, color: colours.surface }).setOrigin(0.5);
      const plate = this.add.graphics();
      const wide = Math.max(20, text.width + 10);
      plate.fillStyle(toNumber(colours.surface), 1).fillRoundedRect(17 - wide / 2, -3, wide + 2, 22, 6);
      plate.fillStyle(toNumber(piece.colour), 1).fillRoundedRect(18 - wide / 2, -2, wide, 20, 5);
      body.add([plate, text]);
    }
    return { body, image, piece, heading };
  }

  private place({ body, piece }: Shown, spot: Spot): void {
    const { x, y } = this.pointOf(spot);
    body.setPosition(x, y + (piece.walks ? 5 : -3));
  }

  private pose({ image, piece, heading }: Shown, steps: number | null, passed = 0): void {
    if (!image || !piece.figure) return;
    const { figure, build, colour, walks } = piece;
    image.show(
      {
        figure,
        build,
        moment: steps ? { clip: "move", time: steps } : { clip: "idle", time: 0 },
        heading: heading + this.angle,
        round: true,
        stand: walks,
        inks: { faction: colour, ink: this.theme.colours.text },
      },
      false,
      passed,
    );
  }

  /** Whoever stands further to the front covers those behind, a hero always the place they are in. */
  private sortPieces(): void {
    this.layer?.sort("y");
  }

  private walkOn(delta: number): void {
    const { walk } = this;
    const shown = walk && this.shown.get(walk.id);
    if (!walk) return;
    walk.time = Math.min(walk.duration, walk.time + Math.min(delta, 100));
    const part = walk.duration > 0 ? walk.time / walk.duration : 1;
    if (shown) {
      const spot = along(walk.spots, part);
      const next = along(walk.spots, Math.min(1, part + 0.02));
      shown.heading = headingTo(spot, next) ?? shown.heading;
      this.moved.set(walk.id, spot);
      this.place(shown, spot);
      this.pose(shown, part * (walk.spots.length - 1), delta);
      this.sortPieces();
    }
    if (part < 1) return;
    this.walk = null;
    this.moved.delete(walk.id);
    if (shown) this.pose(shown, null);
    walk.done();
  }

  /** Dots along the way: filled for today, open for the days after. */
  private drawWay(): void {
    const { lines, theme } = this;
    if (!lines) return;
    lines.clear();
    const { way } = this.picture;
    if (!way) return;
    const [surface, accent] = [toNumber(theme.colours.surface), toNumber(theme.colours.accent)];
    const points = way.hexes.map((hex) => this.centreOf(hex));
    lines.lineStyle(6, surface, 1).strokePoints(vectors(points));
    lines.lineStyle(2.5, accent, 1).strokePoints(vectors(points));
    points.slice(1).forEach(({ x, y }, index) => {
      const last = index === points.length - 2;
      lines.fillStyle(accent, 1).fillCircle(x, y, last ? 9 : 5.5);
      if (index + 1 >= way.today) lines.fillStyle(surface, 1).fillCircle(x, y, last ? 6 : 3);
    });
  }
}
