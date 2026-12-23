// The battlefield: ground, squads as tokens, and what the chosen command would do. Shows what it is given and
// reports hexes; what a tap means is decided outside.
import type Phaser from "phaser";
import type { BattleState, Squad, SquadId } from "../core/battle/state.ts";
import { type Hex, type HexKey, hexKey, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import { HexScene, type HexSceneOptions, toNumber, vectors } from "./HexScene.ts";
import { hexCentre, hexCorners, type Point } from "./hexLayout.ts";

export type BattlePicture = {
  readonly battle: BattleState;
  /** Where the chosen action can go. */
  readonly targets: readonly Hex[];
  /** The hex the player is asking about. */
  readonly chosen: Hex | null;
  readonly preview: {
    readonly paths: readonly { readonly squad: SquadId; readonly hexes: readonly Hex[] }[];
    readonly health: readonly { readonly squad: SquadId; readonly before: number; readonly after: number }[];
    readonly area: readonly Hex[];
  } | null;
};

export type BattleSceneOptions = Omit<HexSceneOptions, "fields"> & {
  readonly picture: BattlePicture;
  /** By unit id: what its token says, and its full health. */
  readonly units: ReadonlyMap<string, { readonly letters: string; readonly health: number }>;
  readonly onTap: (hex: Hex | null) => void;
  /** Mouse only. */
  readonly onPoint: (hex: Hex | null) => void;
};

const RADIUS = 17;
/** Tokens sit a little higher, to leave room for the bar below. */
const LIFT = 5;
const BAR = { width: 30, height: 5, top: 16 };

type Graphics = Phaser.GameObjects.Graphics;

export class BattleScene extends HexScene {
  private readonly options: BattleSceneOptions;
  private picture: BattlePicture;
  private tokens: Phaser.GameObjects.Container | null = null;
  private forecast: Phaser.GameObjects.Container | null = null;

  constructor(options: BattleSceneOptions) {
    super("battle", { ...options, fields: fieldsOf(options.picture.battle) });
    this.options = options;
    this.picture = options.picture;
  }

  override create(): void {
    super.create();
    this.tokens = this.add.container();
    this.forecast = this.add.container();
    this.drawTokens();
    this.drawForecast();
  }

  /** May come before Phaser has started: `create` then draws the latest picture. */
  present(picture: BattlePicture): void {
    const before = this.picture.battle;
    this.picture = picture;
    if (picture.battle.board !== before.board) this.changeFields(fieldsOf(picture.battle));
    if (picture.battle !== before) this.drawTokens();
    this.drawMarks();
    this.drawForecast();
  }

  protected override tapped(field: Field | null): void {
    this.options.onTap(field?.hex ?? null);
  }

  protected override pointed(field: Field | null): void {
    this.options.onPoint(field?.hex ?? null);
  }

  protected override paintMarks(marks: Graphics): void {
    const { battle, targets, chosen, preview } = this.picture;
    const { surface, accent } = this.theme.colours;
    const taken = new Set(battle.squads.filter(({ health }) => health > 0).map(({ hex }) => hexKey(hex)));
    marks.fillStyle(toNumber(accent), 0.35);
    for (const hex of preview?.area ?? []) marks.fillPoints(vectors(hexCorners(hex)), true);
    // A dot on free ground, a ring around a squad: different shapes, not only different colours
    for (const hex of targets) {
      if (taken.has(hexKey(hex))) {
        this.outline(marks, hex);
        continue;
      }
      const { x, y } = hexCentre(hex);
      marks.fillStyle(toNumber(surface), 1).fillCircle(x, y, 7);
      marks.fillStyle(toNumber(accent), 1).fillCircle(x, y, 5);
    }
    if (chosen) {
      marks.fillStyle(toNumber(accent), 0.35).fillPoints(vectors(hexCorners(chosen, 0.94)), true);
      this.outline(marks, chosen);
    }
  }

  private drawTokens(): void {
    const layer = this.tokens;
    if (!layer) return;
    layer.removeAll(true);
    const { battle } = this.picture;
    for (const squad of battle.squads) {
      if (squad.health > 0) this.drawToken(layer, squad, squad.hex, 1);
    }
  }

  private drawToken(layer: Phaser.GameObjects.Container, squad: Squad, hex: Hex, alpha: number): void {
    const { battle } = this.picture;
    const { colours } = this.theme;
    const unit = this.options.units.get(squad.unit);
    const faction = this.colourOf(squad);
    const at = lifted(hex);
    const graphics = this.add.graphics().setAlpha(alpha);
    layer.add(graphics);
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
    const { left, top } = barAt(hex);
    graphics.fillStyle(toNumber(colours.text), 1);
    graphics.fillRect(left - 1, top - 1, BAR.width + 2, BAR.height + 2);
    graphics.fillStyle(toNumber(colours.surface), 1).fillRect(left, top, BAR.width, BAR.height);
    graphics.fillStyle(faction, 1).fillRect(left, top, this.barWidth(squad, squad.health), BAR.height);
    layer.add(this.label(at, unit?.letters ?? "?", 15, colours.text).setAlpha(alpha));
  }

  private drawForecast(): void {
    const layer = this.forecast;
    if (!layer) return;
    layer.removeAll(true);
    const { battle, preview } = this.picture;
    if (!preview) return;
    const { surface, accent, text } = this.theme.colours;
    const squadOf = (id: SquadId) => battle.squads.find((squad) => squad.id === id);
    const graphics = this.add.graphics();
    layer.add(graphics);
    for (const { squad: id, hexes } of preview.paths) {
      const line = vectors(hexes.map(hexCentre));
      graphics.lineStyle(6, toNumber(surface), 1).strokePoints(line);
      graphics.lineStyle(3, toNumber(accent), 1).strokePoints(line);
      const squad = squadOf(id);
      const goal = hexes.at(-1);
      if (squad && goal && !sameHex(goal, squad.hex)) this.drawToken(layer, squad, goal, 0.75);
    }
    // On top of the tokens
    const loss = this.add.graphics();
    layer.add(loss);
    for (const { squad: id, before, after } of preview.health) {
      const squad = squadOf(id);
      if (!squad) continue;
      const { left, top } = barAt(squad.hex);
      const [from, to] = [this.barWidth(squad, before), this.barWidth(squad, after)];
      loss.fillStyle(toNumber(accent), 1);
      loss.fillRect(left + Math.min(from, to), top, Math.abs(to - from), BAR.height);
      const { x, y } = lifted(squad.hex);
      const change = after < before ? `−${before - after}` : `+${after - before}`;
      const label = this.label({ x, y: y - RADIUS - 9 }, after === 0 ? `${change} ✕` : change, 19, text);
      layer.add(label.setStroke(surface, 5));
    }
  }

  private label(at: Point, text: string, size: number, colour: string): Phaser.GameObjects.Text {
    const style = { fontFamily: this.theme.font, fontSize: `${size}px`, fontStyle: "bold", color: colour };
    // Sharp up to a zoom of 1.5
    const resolution = this.pixelRatio * 1.5;
    return this.add.text(at.x, at.y, text, { ...style, resolution }).setOrigin(0.5);
  }

  private barWidth(squad: Squad, health: number): number {
    const most = this.options.units.get(squad.unit)?.health ?? squad.health;
    return (BAR.width * Math.min(health, most)) / most;
  }

  private colourOf(squad: Squad): number {
    const faction = this.theme.factions[this.picture.battle.sides[squad.side]];
    return toNumber(faction?.colour ?? this.theme.colours.muted);
  }
}

function fieldsOf(battle: BattleState): FieldMap {
  return new Map(Object.entries(battle.board) as [HexKey, Field][]);
}

function lifted(hex: Hex): Point {
  const { x, y } = hexCentre(hex);
  return { x, y: y - LIFT };
}

function barAt(hex: Hex): { left: number; top: number } {
  const { x, y } = hexCentre(hex);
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
