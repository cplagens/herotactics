// The battlefield: ground, squads as figures, and what the chosen command would do. Shows what it is given and
// reports hexes; what a tap means is decided outside.
import type Phaser from "phaser";
import type { Reach } from "../core/battle/reach.ts";
import type { BattleState, Squad, SquadId } from "../core/battle/state.ts";
import { type Hex, type HexKey, hexKey, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { FactionId } from "../core/state.ts";
import type { Amounts, Colour } from "../story/types.ts";
import { circlePlaces, type Label, labelText } from "./after.ts";
import { type Frame, flagOf } from "./beats.ts";
import { headingTo, headingToNearest, turnTowards } from "./figures/facing.ts";
import { clipOf, type Moment } from "./figures/pose.ts";
import { FIRE } from "./fire.ts";
import { type CarryHandlers, HexScene, type HexSceneOptions } from "./HexScene.ts";
import { rimOf, type Spot, spotOf } from "./hexLayout.ts";
import { toNumber, vectors } from "./paint.ts";
import { BAR, barAt, lifted, RADIUS, Token, TokenPainter, type UnitLooks } from "./tokens.ts";
import { TurnMarker } from "./turnMarker.ts";

export type BattlePicture = {
  readonly battle: BattleState;
  /** Where the chosen action can go. */
  readonly targets: readonly Hex[];
  /** Those among them who would be healed. */
  readonly healed: readonly Hex[];
  /** The edge that gets dangerous when the next round begins. */
  readonly closing?: readonly Hex[];
  /** Where squads will come that are still on their way. */
  readonly landings?: readonly { readonly hex: Hex; readonly faction: FactionId }[];
  /** The hex the player is asking about. */
  readonly chosen: Hex | null;
  /** What the squad asked about could do in its next turn. */
  readonly reach: (Reach & { readonly faction: FactionId }) | null;
  readonly preview: {
    readonly rolls: readonly (readonly Hex[])[];
    readonly paths: readonly { readonly squad: SquadId; readonly hexes: readonly Hex[] }[];
    /** `after`: least and most health it can have left. */
    readonly health: readonly {
      readonly squad: SquadId;
      readonly before: number;
      readonly after: readonly [number, number];
    }[];
    readonly area: readonly Hex[];
  } | null;
  /** While something is played. `battle` is then the one of this moment. */
  readonly motion: Frame | null;
};

export type BattleSceneOptions = Omit<HexSceneOptions, "fields"> &
  CarryHandlers & {
    readonly picture: BattlePicture;
    readonly units: UnitLooks;
    /** Loot in words, such as "+2 gems". Missing = only the number. */
    readonly lootText?: (loot: Amounts) => string;
    /** Id of the map, if it has one: it may have a light of its own. */
    readonly place?: string | undefined;
    readonly onTap: (hex: Hex | null) => void;
    /** By key: like a tap, but never the second one that does it. */
    readonly onAim: (hex: Hex | null) => void;
    /** Mouse only. */
    readonly onPoint: (hex: Hex | null) => void;
    /** Before each picture, with the milliseconds since the last one. */
    readonly onTick: (passed: number) => void;
  };

/** From the middle of a token up to what happens to it: clear of the bow above its head. */
const LABEL = RADIUS + 35;
const NO_LABELS: readonly Label[] = [];

type Graphics = Phaser.GameObjects.Graphics;

export class BattleScene extends HexScene {
  private readonly options: BattleSceneOptions;
  private picture: BattlePicture;
  private readonly painter: TokenPainter;
  private layer: Phaser.GameObjects.Container | null = null;
  private numbers: Phaser.GameObjects.Container | null = null;
  private readonly tokens = new Map<SquadId, Token>();
  /** Where squads would stand after the chosen command. */
  private readonly ghosts = new Map<SquadId, Token>();
  private ghostLayer: Phaser.GameObjects.Container | null = null;
  private lines: Graphics | null = null;
  private marker: TurnMarker | null = null;
  /** Milliseconds since the start, for whoever waits. */
  private clock = 0;
  private flying: Graphics | null = null;
  private labels = NO_LABELS;
  private labelTexts: Phaser.GameObjects.Text[] = [];
  private forecast: Phaser.GameObjects.Container | null = null;

  constructor(options: BattleSceneOptions) {
    super("battle", { ...options, fields: fieldsOf(options.picture.battle) });
    this.options = options;
    this.picture = options.picture;
    this.painter = new TokenPainter(this, options.theme, options.pixelRatio, options.units);
  }

  override create(): void {
    super.create();
    this.marker = new TurnMarker(this, this.theme);
    this.layer = this.add.container();
    this.numbers = this.add.container();
    this.lines = this.add.graphics();
    this.ghostLayer = this.add.container();
    this.forecast = this.add.container();
    this.flying = this.add.graphics();
    this.marker.raise();
    this.drawSquads();
  }

  override update(time: number, delta: number): void {
    super.update(time, delta);
    this.options.onTick(delta);
    this.clock += delta;
    this.drawFigures(delta);
    this.markTurn(delta);
  }

  /** May come before Phaser has started: `create` then draws the latest picture. */
  present(picture: BattlePicture): void {
    const before = this.picture.battle;
    this.picture = picture;
    if (picture.battle.board !== before.board) this.changeFields(fieldsOf(picture.battle));
    this.drawMarks();
    this.drawSquads();
    const active = this.activeSquad();
    // The next one may stand where the player has zoomed away from
    if (active && picture.battle.active !== before.active) this.lookAt(active.hex, false, undefined, 0.46);
  }

  protected override carry(): CarryHandlers {
    return this.options;
  }

  private activeSquad(): Squad | null {
    const { battle } = this.picture;
    return (!battle.winner && battle.squads.find(({ id }) => id === battle.active)) || null;
  }

  /** Not while something is played: then the motion shows who acts. */
  private markTurn(passed: number): void {
    const squad = this.picture.motion ? null : this.activeSquad();
    const at = squad && {
      middle: this.centreOf(squad.hex),
      corners: (scale: number) => this.cornersOf(squad.hex, scale),
    };
    this.marker?.show(at, this.still(), passed);
  }

  protected override redraw(): void {
    super.redraw();
    this.drawSquads();
  }

  private drawSquads(): void {
    this.drawTokens();
    this.drawForecast();
    this.drawMotion();
  }

  protected override tapped(field: Field | null): void {
    this.options.onTap(field?.hex ?? null);
  }

  protected override cursor(): Hex | null {
    return this.picture.chosen ?? this.activeSquad()?.hex ?? null;
  }

  protected override aimed(field: Field | null): void {
    this.options.onAim(field?.hex ?? null);
  }

  protected override pointed(field: Field | null): void {
    this.options.onPoint(field?.hex ?? null);
  }

  protected override paintMarks(marks: Graphics): void {
    const { battle, targets, chosen, reach, preview, motion, closing = [] } = this.picture;
    const { surface, accent, text } = this.theme.colours;
    marks.fillStyle(toNumber(FIRE), 0.35);
    for (const hex of closing) marks.fillPoints(vectors(this.cornersOf(hex, 0.5)), true);
    const taken = new Set(battle.squads.filter(({ health }) => health > 0).map(({ hex }) => hexKey(hex)));
    for (const { hexes, holder } of circlePlaces(battle)) {
      const owner = (holder && this.theme.factions[battle.sides[holder]]?.colour) ?? accent;
      this.border(marks, hexes, owner);
    }
    for (const key of Object.keys(battle.fires) as HexKey[]) {
      const hex = battle.board[key]?.hex;
      if (hex) marks.fillStyle(toNumber(FIRE), 0.55).fillPoints(vectors(this.cornersOf(hex, 0.8)), true);
    }
    for (const key of Object.keys(battle.barriers) as HexKey[]) this.barrier(marks, battle, key);
    for (const [key, { side }] of Object.entries(battle.traps)) {
      const hex = battle.board[key as HexKey]?.hex;
      const colour = this.theme.factions[battle.sides[side]]?.colour ?? text;
      if (!hex) continue;
      const rim = vectors(this.cornersOf(hex, 0.5));
      marks.fillStyle(toNumber(surface), 0.8).fillPoints(rim, true);
      marks.lineStyle(4, toNumber(colour), 1).strokePoints(rim, true, true);
      marks.lineStyle(3, toNumber(colour), 1);
      const teeth = this.cornersOf(hex, 0.18);
      rim.forEach((corner, at) => {
        const tip = teeth[at];
        if (tip) marks.strokePoints(vectors([corner, tip]));
      });
    }
    // Neutral blocks: stories with obstacles bring models, see view3d
    for (const key of Object.keys(battle.obstacles) as HexKey[]) {
      const hex = battle.board[key]?.hex;
      if (!hex) continue;
      marks.fillStyle(toNumber(text), 1).fillPoints(vectors(this.cornersOf(hex, 0.6)), true);
      marks.lineStyle(3, toNumber(surface), 1).strokePoints(vectors(this.cornersOf(hex, 0.6)), true, true);
    }
    marks.fillStyle(toNumber(accent), 0.35);
    for (const hex of preview?.area ?? motion?.area ?? [])
      marks.fillPoints(vectors(this.cornersOf(hex)), true);
    // A tile on free ground, a ring around a squad: different shapes, not only different colours
    for (const hex of targets) {
      if (taken.has(hexKey(hex))) {
        this.outline(marks, hex);
        continue;
      }
      this.tile(marks, hex, accent);
    }
    if (reach) {
      for (const hex of reach.moves)
        this.tile(marks, hex, this.theme.factions[reach.faction]?.colour ?? accent);
      this.border(marks, reach.strikes, text);
    }
    if (chosen) {
      marks.fillStyle(toNumber(accent), 0.35).fillPoints(vectors(this.cornersOf(chosen, 0.94)), true);
      this.outline(marks, chosen);
    }
  }

  /** One line around all of them. */
  private border(marks: Graphics, hexes: readonly Hex[], front: Colour): void {
    const rim = rimOf(hexes).map(({ hex, edge }) => {
      const corners = this.cornersOf(hex);
      return vectors([corners[edge], corners[(edge + 1) % 6]].filter((corner) => corner !== undefined));
    });
    for (const [width, colour] of [
      [6, this.theme.colours.surface],
      [3, front],
    ] as const) {
      marks.lineStyle(width, toNumber(colour), 1);
      for (const edge of rim) marks.strokePoints(edge);
    }
  }

  /** "Can go there". The light line keeps it visible on ground of a similar colour. */
  private tile(marks: Graphics, hex: Hex, colour: Colour): void {
    const corners = vectors(this.cornersOf(hex, 0.8));
    marks.fillStyle(toNumber(colour), 0.4).fillPoints(corners, true);
    marks.lineStyle(4.5, toNumber(this.theme.colours.surface), 1).strokePoints(corners, true, true);
    marks.lineStyle(2, toNumber(colour), 1).strokePoints(corners, true, true);
  }

  /** A line across the hex with short bars: whoever it belongs to shows by colour, that it blocks by its shape. */
  private barrier(marks: Graphics, battle: BattleState, key: HexKey): void {
    const [hex, side] = [battle.board[key]?.hex, battle.barriers[key]?.side];
    if (!hex || !side) return;
    const { surface, text } = this.theme.colours;
    const colour = this.theme.factions[battle.sides[side]]?.colour ?? text;
    const rim = vectors(this.cornersOf(hex, 0.86));
    marks.fillStyle(toNumber(surface), 0.5).fillPoints(rim, true);
    const corners = this.cornersOf(hex, 0.86);
    const bars = [0, 1, 2].flatMap((index) => {
      const [from, to] = [corners[index], corners[index + 3]];
      return from && to ? [vectors([from, to])] : [];
    });
    for (const [width, paint] of [
      [8, surface],
      [4, colour],
    ] as const) {
      marks.lineStyle(width, toNumber(paint), 1).strokePoints(rim, true, true);
      for (const bar of bars) marks.strokePoints(bar);
    }
  }

  private drawTokens(): void {
    const { layer, numbers, painter } = this;
    if (!layer || !numbers) return;
    const { battle, motion } = this.picture;
    for (const squad of battle.squads) {
      const moving = motion?.squads.get(squad.id);
      let token = this.tokens.get(squad.id);
      if (!token) {
        token = new Token(painter);
        layer.add(token.body);
        numbers.add(token.numbers);
        this.tokens.set(squad.id, token);
      }
      token.update(battle, squad);
      // A squad that was just routed stays until it has faded
      if (squad.health > 0 || moving) token.place(this.pointOf(this.spotNow(squad)), moving?.alpha ?? 1);
      else token.hide();
    }
    this.drawFigures(0);
    // Whoever stands further to the front covers those behind
    layer.sort("y");
    numbers.sort("y");
    // Nobody hides the values of whoever acts now
    const active = this.tokens.get(battle.active);
    if (active) numbers.bringToTop(active.numbers);
  }

  /** What everyone does and where they look, at this moment. */
  private drawFigures(passed: number): void {
    const { battle, motion } = this.picture;
    const still = this.still();
    battle.squads.forEach((squad, index) => {
      const token = this.tokens.get(squad.id);
      if (!token?.body.visible) return;
      const act = motion?.acts.get(squad.id);
      const goal = act?.towards
        ? headingTo(this.spotNow(squad), act.towards)
        : this.headingFrom(this.spotNow(squad), squad, token.heading);
      // Nobody left to look at: stays as it is
      if (goal !== null) {
        token.heading = still || token.heading === null ? goal : turnTowards(token.heading, goal, passed);
      }
      token.pose(battle, act ?? this.waiting(squad, index, still), this.angle, !act, passed);
      token.surrender(flagOf(battle, motion, squad), still ? 0 : this.clock + index * 400);
    });
  }

  private waiting(squad: Squad, index: number, still: boolean): Moment {
    const { winner } = this.picture.battle;
    const clip = winner ? (winner === squad.side ? "win" : "lose") : "idle";
    if (still) return { clip, time: 0 };
    const figure = this.painter.lookOf(squad)?.figure;
    const duration = (figure && clipOf(figure, clip)?.duration) ?? 2000;
    // Not all in step
    return { clip, time: this.clock / duration + index * 0.37 };
  }

  private headingFrom(spot: Spot, squad: Squad, heading: number | null): number | null {
    const enemies = this.picture.battle.squads.filter(
      ({ side, health }) => side !== squad.side && health > 0,
    );
    return headingToNearest(
      spot,
      enemies.map((enemy) => this.spotNow(enemy)),
      heading,
    );
  }

  private spotNow({ id, hex }: Squad): Spot {
    return this.picture.motion?.squads.get(id)?.at ?? spotOf(hex, this.heightOf(hex));
  }

  private drawMotion(): void {
    const { flying, painter } = this;
    if (!flying) return;
    const { surface, accent, text } = this.theme.colours;
    const { shot = null, labels = NO_LABELS, rise = 0 } = this.picture.motion ?? {};
    flying.clear();
    if (shot) {
      const { x, y } = lifted(this.pointOf(shot));
      flying.fillStyle(toNumber(surface), 1).fillCircle(x, y, 8);
      flying.fillStyle(toNumber(accent), 1).fillCircle(x, y, 5);
    }
    if (labels !== this.labels) {
      this.labels = labels;
      for (const old of this.labelTexts) old.destroy();
      this.labelTexts = labels.map((label) =>
        painter
          .label(this.centreOf(label.hex), labelText(label, this.options.lootText), 19, text)
          .setStroke(surface, 5),
      );
    }
    this.labelTexts.forEach((label, index) => {
      const hex = labels[index]?.hex;
      if (!hex) return;
      const { x, y } = lifted(this.centreOf(hex));
      label.setPosition(x, y - LABEL - 12 * rise);
    });
  }

  private drawForecast(): void {
    const { forecast: layer, ghostLayer, lines } = this;
    if (!layer || !ghostLayer || !lines) return;
    layer.removeAll(true);
    lines.clear();
    for (const ghost of this.ghosts.values()) ghost.hide();
    const { battle, preview, healed } = this.picture;
    const { surface, accent, text } = this.theme.colours;
    if (!preview) {
      // Beside the head, clear of the bow above it
      for (const hex of healed) {
        const { x, y } = lifted(this.centreOf(hex));
        layer.add(
          this.painter.label({ x: x + 17, y: y - LABEL + 22 }, "+", 26, accent).setStroke(surface, 6),
        );
      }
      return;
    }
    const squadOf = (id: SquadId) => battle.squads.find((squad) => squad.id === id);
    for (const roll of preview.rolls) {
      const line = vectors(roll.map((hex) => this.centreOf(hex)));
      lines.lineStyle(3, toNumber(accent), 1).strokePoints(line);
    }
    for (const { squad: id, hexes } of preview.paths) {
      const line = vectors(hexes.map((hex) => this.centreOf(hex)));
      lines.lineStyle(6, toNumber(surface), 1).strokePoints(line);
      lines.lineStyle(3, toNumber(accent), 1).strokePoints(line);
      const squad = squadOf(id);
      const goal = hexes.at(-1);
      if (squad && goal && !sameHex(goal, squad.hex)) {
        let ghost = this.ghosts.get(id);
        if (!ghost) {
          ghost = new Token(this.painter);
          ghostLayer.add([ghost.body, ghost.numbers]);
          this.ghosts.set(id, ghost);
        }
        ghost.update(battle, squad);
        ghost.heading = this.headingFrom(spotOf(goal, this.heightOf(goal)), squad, null);
        ghost.pose(battle, { clip: "idle", time: 0 }, this.angle);
        ghost.place(this.centreOf(goal), 0.75);
      }
    }
    // On top of the tokens
    const loss = this.add.graphics();
    layer.add(loss);
    for (const { squad: id, before, after } of preview.health) {
      const squad = squadOf(id);
      if (!squad) continue;
      const { left, top } = barAt(this.centreOf(squad.hex));
      const [least, most] = after;
      const widthOf = (health: number) => this.painter.barWidth(squad, health);
      const [low, high, now] = [widthOf(least), widthOf(most), widthOf(before)];
      // Full colour for what is certain, half for what luck decides
      loss.fillStyle(toNumber(accent), 1);
      loss.fillRect(left + Math.min(now, high), top, Math.abs(high - now), BAR.height);
      loss.fillStyle(toNumber(accent), 0.5);
      loss.fillRect(left + low, top, high - low, BAR.height);
      const { x, y } = lifted(this.centreOf(squad.hex));
      const label = this.painter.label({ x, y: y - LABEL }, changeText(before, after), 19, text);
      layer.add(label.setStroke(surface, 5));
    }
  }
}

/** "−7–9 ✕?": loses 7 to 9 health and may be routed. */
function changeText(before: number, [least, most]: readonly [number, number]): string {
  if (least > before) return `+${least - before}`;
  const loss = least === most ? `${before - least}` : `${before - most}–${before - least}`;
  return `−${loss}${least > 0 ? "" : most > 0 ? " ✕?" : " ✕"}`;
}

function fieldsOf(battle: BattleState): FieldMap {
  return new Map(Object.entries(battle.board) as [HexKey, Field][]);
}
