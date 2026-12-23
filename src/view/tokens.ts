// Squads as tokens: a figure or letters, health bar and what is on them.
import type Phaser from "phaser";
import type { BattleState, Squad } from "../core/battle/state.ts";
import type { FigureDef } from "../story/figure.ts";
import type { Colour, Theme } from "../story/types.ts";
import type { Inks } from "./figures/draw.ts";
import { FigureImage } from "./figures/FigureImage.ts";
import type { Moment } from "./figures/pose.ts";
import type { Build } from "./figures/size.ts";
import type { Point } from "./hexLayout.ts";
import { toNumber, vectors } from "./paint.ts";

/** By unit id: what its token shows. */
export type UnitLooks = ReadonlyMap<string, UnitLook>;
export type UnitLook = {
  readonly letters: string;
  /** Without one there are the letters. */
  readonly figure: FigureDef | null;
  readonly build: Build;
  /** When unhurt. */
  readonly health: number;
  readonly attack: number;
  readonly armour: number;
  /** 1 = only neighbours: then the token has no bow. */
  readonly range: number;
};

type Graphics = Phaser.GameObjects.Graphics;

export const RADIUS = 17;
/** Tokens stand upright on the ground, with the bar at their feet. */
const LIFT = 12;
export const BAR = { width: 30, height: 11, top: 9 };

/** Told apart by shape, each around a number. */
const SHIELD: readonly Point[] = [
  { x: -6.5, y: -7 },
  { x: 6.5, y: -7 },
  { x: 6.5, y: 3 },
  { x: 0, y: 8.5 },
  { x: -6.5, y: 3 },
];
/** A drawn bow with its arrow, for whoever strikes from a distance. */
const BOW: readonly (readonly Point[])[] = [
  [
    { x: -2, y: -6 },
    { x: 1.5, y: -4 },
    { x: 3, y: 0 },
    { x: 1.5, y: 4 },
    { x: -2, y: 6 },
    { x: -5, y: 0 },
    { x: -2, y: -6 },
  ],
  [
    { x: -5, y: 0 },
    { x: 7, y: 0 },
  ],
  [
    { x: 4.5, y: -2.5 },
    { x: 7, y: 0 },
    { x: 4.5, y: 2.5 },
  ],
];
/** For the damage. */
const BURST: readonly Point[] = Array.from({ length: 16 }, (_, index) => {
  const [angle, far] = [(index * Math.PI) / 8, index % 2 === 0 ? 10.5 : 7.5];
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far };
});

/** Taller than any figure, with the cloth above the head. */
const POLE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 0, y: -62 },
];
const CLOTH: readonly Point[] = [
  { x: 0, y: -62 },
  { x: 9, y: -65 },
  { x: 18, y: -60 },
  { x: 27, y: -63 },
  { x: 27, y: -46 },
  { x: 18, y: -43 },
  { x: 9, y: -48 },
  { x: 0, y: -45 },
];

export class TokenPainter {
  private readonly scene: Phaser.Scene;
  private readonly theme: Theme;
  private readonly pixelRatio: number;
  private readonly units: UnitLooks;

  constructor(scene: Phaser.Scene, theme: Theme, pixelRatio: number, units: UnitLooks) {
    this.scene = scene;
    this.theme = theme;
    this.pixelRatio = pixelRatio;
    this.units = units;
  }

  lookOf(squad: Squad): UnitLook | undefined {
    return this.units.get(squad.unit);
  }

  figureImage(): FigureImage {
    // Sharp up to a zoom of 1.25
    return new FigureImage(this.scene, this.pixelRatio * 1.25);
  }

  container(): Phaser.GameObjects.Container {
    return this.scene.add.container();
  }

  /** What lies under the figure. Without a figure the whole token. */
  ground(battle: BattleState, squad: Squad): Phaser.GameObjects.GameObject[] {
    const { colours } = this.theme;
    const graphics = this.scene.add.graphics();
    const text = toNumber(colours.text);
    const active = squad.id === battle.active && !battle.winner;
    const look = this.lookOf(squad);
    // The shadow ties the token to its hex
    graphics.fillStyle(text, 0.3).fillEllipse(0, look?.figure ? 0 : 6, 46, look?.figure ? 32 : 20);
    if (look?.figure) {
      if (!active) return [graphics];
      graphics.lineStyle(6, toNumber(colours.surface), 1).strokeEllipse(0, -2, 48, 34);
      graphics.lineStyle(3.5, toNumber(colours.accent), 1).strokeEllipse(0, -2, 48, 34);
      return [graphics];
    }
    const at = { x: 0, y: -LIFT };
    if (active) outlineShape(graphics, squad, at, RADIUS + 4, 4, toNumber(colours.accent));
    fillShape(graphics, squad, at, RADIUS + 2, text);
    fillShape(graphics, squad, at, RADIUS + 1, this.colourOf(battle, squad));
    fillShape(graphics, squad, at, RADIUS - 3, toNumber(colours.surface));
    return [graphics, this.label(at, look?.letters ?? "?", 15, colours.text)];
  }

  /** Health and values, on top of the figure. */
  values(battle: BattleState, squad: Squad): Phaser.GameObjects.GameObject[] {
    const { colours } = this.theme;
    const graphics = this.scene.add.graphics();
    const [text, surface] = [toNumber(colours.text), toNumber(colours.surface)];
    const at = { x: 0, y: -LIFT };
    // A shield is a shell around the squad, poison three drops
    if (squad.shield > 0) {
      graphics.fillStyle(surface, 0.1).fillEllipse(at.x, at.y - 2, 42, 46);
      graphics.lineStyle(2.5, text, 1).strokeEllipse(at.x, at.y - 2, 43, 47);
      graphics.lineStyle(1.5, surface, 1).strokeEllipse(at.x, at.y - 2, 42, 46);
    }
    if (squad.poison) {
      for (const [x, y] of [
        [-20, -22],
        [-15, -29],
        [-23, -31],
      ] as const) {
        graphics.fillStyle(surface, 1).fillCircle(x, y, 3.8);
        graphics.fillStyle(text, 1).fillCircle(x, y, 2.6);
      }
    }
    const { left, top } = barAt({ x: 0, y: 0 });
    graphics.fillStyle(text, 1).fillRect(left - 1, top - 1, BAR.width + 2, BAR.height + 2);
    graphics.fillStyle(surface, 1).fillRect(left, top, BAR.width, BAR.height);
    graphics.fillStyle(this.colourOf(battle, squad), 1);
    graphics.fillRect(left, top, this.barWidth(squad, squad.health), BAR.height);
    const middle = top + BAR.height / 2;
    const health = this.label({ x: 0, y: middle }, String(squad.health), 12, colours.text);
    // Readable on the full and on the empty part of the bar
    const texts = [health.setStroke(colours.surface, 3)];
    const badge = (at: Point, value: number, colour: Colour, corners: readonly Point[]) => {
      const shape = vectors(corners.map((corner) => ({ x: at.x + corner.x, y: at.y + corner.y })));
      graphics.fillStyle(toNumber(colour), 1).fillPoints(shape, true);
      graphics.lineStyle(1.2, surface, 1).strokePoints(shape, true, true);
      texts.push(this.label(at, String(value), 11, colours.surface));
    };
    const look = this.lookOf(squad);
    const side = 20;
    // Beside the stand: further down they would cover, or be covered by, whoever stands in front
    // What it deals on the left, what it takes on the right
    if (look) badge({ x: -side, y: 0 }, look.attack, colours.accent, BURST);
    // Whoever defends holds up a much larger shield
    const shield = squad.defending ? SHIELD.map(({ x, y }) => ({ x: x * 1.7, y: y * 1.7 })) : SHIELD;
    const armour = look?.armour ?? 0;
    if (armour > 0 || squad.defending) badge({ x: side, y: 0 }, armour, colours.text, shield);
    if (look && look.range > 1) texts.push(this.bow(graphics, { x: 0, y: -49 }, look.range));
    return [graphics, ...texts];
  }

  /** Above the head, away from the other values, so that its mere presence says "strikes from a distance". */
  private bow(graphics: Graphics, at: Point, range: number): Phaser.GameObjects.Text {
    const { colours } = this.theme;
    const [text, surface] = [toNumber(colours.text), toNumber(colours.surface)];
    graphics.fillStyle(surface, 1).fillRoundedRect(at.x - 15, at.y - 9.5, 30, 19, 6);
    graphics.fillStyle(text, 1).fillRoundedRect(at.x - 13.5, at.y - 8, 27, 16, 5);
    graphics.lineStyle(1.6, surface, 1);
    for (const line of BOW) {
      graphics.strokePoints(vectors(line.map(({ x, y }) => ({ x: at.x - 5 + x, y: at.y + y }))));
    }
    return this.label({ x: at.x + 8, y: at.y }, String(range), 12, colours.surface);
  }

  /** A white flag on its pole. The origin is the foot of the pole, so that it can sway. */
  flag(): Graphics {
    const [text, surface] = [toNumber(this.theme.colours.text), toNumber(this.theme.colours.surface)];
    const graphics = this.scene.add.graphics();
    graphics.lineStyle(5, surface, 1).strokePoints(vectors(POLE));
    graphics.lineStyle(2.5, text, 1).strokePoints(vectors(POLE));
    graphics.fillStyle(0xffffff, 1).fillPoints(vectors(CLOTH), true);
    graphics.lineStyle(1.8, text, 1).strokePoints(vectors(CLOTH), true, true);
    return graphics;
  }

  label(at: Point, text: string, size: number, colour: string): Phaser.GameObjects.Text {
    const style = { fontFamily: this.theme.font, fontSize: `${size}px`, fontStyle: "bold", color: colour };
    // Sharp up to a zoom of 1.5
    const resolution = this.pixelRatio * 1.5;
    return this.scene.add.text(at.x, at.y, text, { ...style, resolution }).setOrigin(0.5);
  }

  barWidth(squad: Squad, health: number): number {
    const most = this.units.get(squad.unit)?.health ?? squad.health;
    return (BAR.width * Math.min(health, most)) / most;
  }

  private colourOf(battle: BattleState, squad: Squad): number {
    return toNumber(this.inksOf(battle, squad).faction);
  }

  inksOf(battle: BattleState, squad: Squad): Inks {
    const { factions, colours } = this.theme;
    return { faction: factions[battle.sides[squad.side]]?.colour ?? colours.muted, ink: colours.text };
  }
}

/** One squad on the board, in two halves: its numbers stay readable when somebody stands in front of its figure. */
export class Token {
  /** The origin of both is the centre of the hex, so moving them moves everything. */
  readonly body: Phaser.GameObjects.Container;
  readonly numbers: Phaser.GameObjects.Container;
  /** Where it looks on the ground. Null: it has not looked anywhere yet. */
  heading: number | null = null;
  private readonly painter: TokenPainter;
  private figure: FigureImage | null = null;
  private squad: Squad | null = null;
  private active = false;
  private flag: Graphics | null = null;

  constructor(painter: TokenPainter) {
    this.painter = painter;
    this.body = painter.container();
    this.numbers = painter.container();
  }

  /** New letters are expensive and motion comes 60 times a second: only what looks different is drawn anew. */
  update(battle: BattleState, squad: Squad): void {
    const active = squad.id === battle.active && !battle.winner;
    if (this.squad === squad && this.active === active) return;
    const { body, numbers, painter } = this;
    this.squad = squad;
    this.active = active;
    if (painter.lookOf(squad)?.figure) this.figure ??= painter.figureImage();
    if (this.figure) body.remove(this.figure.image);
    body.removeAll(true);
    numbers.removeAll(true);
    this.flag = null;
    body.add(painter.ground(battle, squad));
    if (this.figure) body.add(this.figure.image);
    numbers.add(painter.values(battle, squad));
  }

  place({ x, y }: Point, alpha: number): void {
    for (const half of [this.body, this.numbers]) half.setPosition(x, y).setAlpha(alpha).setVisible(true);
  }

  /** `part`: how far it is up, 0 = no flag. `time` in milliseconds lets it sway. */
  surrender(part: number, time: number): void {
    if (part === 0 && !this.flag) return;
    if (!this.flag) {
      this.flag = this.painter.flag().setPosition(-13, 2);
      this.numbers.add(this.flag);
    }
    this.flag.setVisible(part > 0).setScale(1, part);
    this.flag.setRotation(Math.sin(time / 320) * 0.07);
  }

  hide(): void {
    for (const half of [this.body, this.numbers]) half.setVisible(false);
  }

  /** `angle`: how the map is turned. `calm`: see `FigureImage.show`. */
  pose(battle: BattleState, moment: Moment, angle: number, calm = false, passed = 0): void {
    const { figure, squad, painter } = this;
    if (!figure || !squad) return;
    const look = painter.lookOf(squad);
    if (!look?.figure) return;
    const view = {
      figure: look.figure,
      build: look.build,
      moment,
      heading: (this.heading ?? 0) + angle,
      round: squad.side === "attacker",
      inks: painter.inksOf(battle, squad),
    };
    figure.show(view, calm, passed);
  }
}

/** The middle of a token whose hex has its centre here. */
export function lifted({ x, y }: Point): Point {
  return { x, y: y - LIFT };
}

export function barAt({ x, y }: Point): { left: number; top: number } {
  return { left: x - BAR.width / 2, top: y + BAR.top };
}

// Round for the attacker, square for the defender: sides differ without colour, even if a faction fights itself
function fillShape(
  graphics: Graphics,
  { side }: Squad,
  { x, y }: Point,
  radius: number,
  colour: number,
): void {
  graphics.fillStyle(colour, 1);
  if (side === "attacker") graphics.fillCircle(x, y, radius);
  else graphics.fillRoundedRect(x - radius, y - radius, 2 * radius, 2 * radius, 4);
}

function outlineShape(
  graphics: Graphics,
  { side }: Squad,
  { x, y }: Point,
  radius: number,
  width: number,
  colour: number,
): void {
  graphics.lineStyle(width, colour, 1);
  if (side === "attacker") graphics.strokeCircle(x, y, radius);
  else graphics.strokeRoundedRect(x - radius, y - radius, 2 * radius, 2 * radius, 4);
}
