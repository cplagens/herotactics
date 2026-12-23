// Squads as tokens: shape, letters, health bar and what is on them.
import type Phaser from "phaser";
import type { BattleState, Squad } from "../core/battle/state.ts";
import type { Theme } from "../story/types.ts";
import type { Point } from "./hexLayout.ts";
import { toNumber, vectors } from "./paint.ts";

/** By unit id: what its token says. */
export type UnitLooks = ReadonlyMap<
  string,
  {
    readonly letters: string;
    /** When unhurt. */
    readonly health: number;
    readonly armour: number;
    /** 1 = only neighbours: then the token does not mention it. */
    readonly range: number;
  }
>;

type Graphics = Phaser.GameObjects.Graphics;

export const RADIUS = 17;
/** Tokens stand upright on the ground, with the bar at their feet. */
const LIFT = 12;
export const BAR = { width: 34, height: 11, top: 7 };

/** Armour on the left, range on the right: told apart by shape, around a number in the middle. */
const SHIELD: readonly Point[] = [
  { x: -7, y: -8 },
  { x: 7, y: -8 },
  { x: 7, y: 3 },
  { x: 0, y: 9 },
  { x: -7, y: 3 },
];
const ARROW: readonly Point[] = [
  { x: -6, y: -8 },
  { x: 5, y: -8 },
  { x: 11, y: 0 },
  { x: 5, y: 8 },
  { x: -6, y: 8 },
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

  /** The origin of the container is the centre of the hex, so moving it moves everything. */
  token(battle: BattleState, squad: Squad): Phaser.GameObjects.Container {
    const { colours } = this.theme;
    const faction = this.colourOf(battle, squad);
    const at = { x: 0, y: -LIFT };
    const graphics = this.scene.add.graphics();
    // The shadow ties the token to its hex
    graphics.fillStyle(toNumber(colours.text), 0.3).fillEllipse(0, 6, 46, 20);
    if (squad.id === battle.active && !battle.winner) {
      outlineShape(graphics, squad, at, RADIUS + 4, 4, toNumber(colours.accent));
    }
    fillShape(graphics, squad, at, RADIUS + 2, toNumber(colours.text));
    fillShape(graphics, squad, at, RADIUS + 1, faction);
    fillShape(graphics, squad, at, RADIUS - 3, toNumber(colours.surface));
    // A shield is a second ring inside, poison three drops
    if (squad.shield > 0) outlineShape(graphics, squad, at, RADIUS - 5, 2, toNumber(colours.text));
    if (squad.poison) {
      graphics.fillStyle(toNumber(colours.text), 1);
      for (const step of [-5, 0, 5]) graphics.fillCircle(at.x + step, at.y - 10, 1.8);
    }
    const { left, top } = barAt({ x: 0, y: 0 });
    graphics.fillStyle(toNumber(colours.text), 1);
    graphics.fillRect(left - 1, top - 1, BAR.width + 2, BAR.height + 2);
    graphics.fillStyle(toNumber(colours.surface), 1).fillRect(left, top, BAR.width, BAR.height);
    graphics.fillStyle(faction, 1).fillRect(left, top, this.barWidth(squad, squad.health), BAR.height);
    const look = this.units.get(squad.unit);
    const letters = this.label(at, look?.letters ?? "?", 15, colours.text);
    const health = this.label({ x: 0, y: top + BAR.height / 2 }, String(squad.health), 12, colours.text);
    // Readable on the full and on the empty part of the bar
    health.setStroke(colours.surface, 3);
    const texts = [letters, health];
    const badge = (x: number, value: number, corners: readonly Point[]) => {
      const middle = { x, y: at.y - RADIUS + 4 };
      const shape = vectors(corners.map((corner) => ({ x: middle.x + corner.x, y: middle.y + corner.y })));
      graphics.fillStyle(toNumber(colours.text), 1).fillPoints(shape, true);
      graphics.lineStyle(1.5, toNumber(colours.surface), 1).strokePoints(shape, true, true);
      texts.push(this.label(middle, String(value), 12, colours.surface));
    };
    if (look && look.armour > 0) badge(-RADIUS + 3, look.armour, SHIELD);
    if (look && look.range > 1) badge(RADIUS - 3, look.range, ARROW);
    return this.scene.add.container(0, 0, [graphics, ...texts]);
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
    const faction = this.theme.factions[battle.sides[squad.side]];
    return toNumber(faction?.colour ?? this.theme.colours.muted);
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
