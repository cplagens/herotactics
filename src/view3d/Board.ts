// The battlefield in three dimensions. Like the drawn one (view/BattleScene.ts) it shows what it is given and reports
// hexes; what a tap means is decided outside.
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  ConeGeometry,
  DirectionalLight,
  type Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import type { BattleState } from "../core/battle/state.ts";
import { type Hex, type HexKey, hexKey, neighbours, sameHex } from "../core/hex.ts";
import type { Field, FieldMap } from "../core/map.ts";
import type { ModelsLook } from "../story/model.ts";
import type { BattlePicture, BattleSceneOptions } from "../view/BattleScene.ts";
import { hexOn, type Point } from "../view/hexLayout.ts";
import { Effects } from "./effects.ts";
import { Eye } from "./eye.ts";
import { groundOf } from "./ground.ts";
import type { Kit } from "./kit.ts";
import { Labels } from "./labels.ts";
import { Marks } from "./marks.ts";
import { rim, STEP, spaceAt, groundOf as underneath } from "./space.ts";
import { Squads } from "./squads.ts";
import { Things } from "./things.ts";

export type BoardOptions = Omit<BattleSceneOptions, "pixelRatio"> & {
  readonly kit: Kit;
  readonly models: ModelsLook;
  /** Ids of terrain without a floor. */
  readonly chasms: ReadonlySet<string>;
};

/** Phones report up to 4. More than 2 costs a lot of pixels that nobody sees. */
const MAX_PIXEL_RATIO = 2;
/** While nothing is played, every second picture is enough: that spares the battery. */
const CALM_PICTURE = 30;

export class Board {
  readonly eye: Eye;
  readonly fields = (): FieldMap => this.map;
  private readonly options: BoardOptions;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly labels = new Labels();
  private readonly marks: Marks;
  private readonly squads: Squads;
  private readonly things: Things;
  private readonly effects = new Effects();
  private readonly arrow: Mesh;
  private ground: Group | null = null;
  private map: FieldMap;
  private picture: BattlePicture;
  private hovered: Hex | null = null;
  private clock = 0;
  private waited = 0;

  constructor(parent: HTMLElement, options: BoardOptions) {
    this.options = options;
    this.picture = options.picture;
    this.map = fieldsOf(options.picture.battle);
    const { theme, kit, models } = options;
    const { background, highlight } = theme.colours;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(MAX_PIXEL_RATIO, Math.max(1, window.devicePixelRatio)));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    parent.append(this.renderer.domElement, this.labels.element);

    this.eye = new Eye(options.insets ?? { top: 0, bottom: 0 });
    this.scene.background = skyOf(background);
    this.marks = new Marks(this.heightOf);
    this.things = new Things(kit, models.obstacles, this.heightOf);
    this.squads = new Squads({
      ...{ kit, look: models, theme, units: options.units, labels: this.labels },
      ...{ heightOf: this.heightOf, screenOf: (place) => this.eye.screenOf(place) },
    });
    this.arrow = new Mesh(
      new ConeGeometry(0.3, 0.55, 4).rotateX(Math.PI),
      new MeshBasicMaterial({ color: highlight, toneMapped: false }),
    );
    this.scene.add(this.marks.group, this.squads.group, this.things.group, this.effects.group, this.arrow);
    this.light();
    this.lay();
    this.resize(parent.clientWidth, parent.clientHeight);
    this.drawMarks();
  }

  private light(): void {
    const corners = this.corners();
    const reach = Math.max(...corners.map((corner) => corner.length())) + 4;
    const middle = corners
      .reduce((sum, corner) => sum.add(corner), new Vector3())
      .divideScalar(corners.length);
    const sun = new DirectionalLight("#fff0d2", 3.1);
    sun.position.copy(middle).add(new Vector3(-14, 26, 12));
    sun.target.position.copy(middle);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const { camera } = sun.shadow;
    const half = reach / 1.6;
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 80 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    // From behind, so that figures stand out from the ground
    const rimLight = new DirectionalLight("#9fc4ff", 1.1);
    rimLight.position.copy(middle).add(new Vector3(10, 9, -18));
    rimLight.target.position.copy(middle);
    this.scene.add(
      sun,
      sun.target,
      rimLight,
      rimLight.target,
      new HemisphereLight("#cfe2ff", "#6b5a48", 1.25),
    );
  }

  private lay(): void {
    if (this.ground) this.scene.remove(this.ground);
    this.ground = groundOf(this.map, this.options.theme, (terrain) => this.options.chasms.has(terrain));
    this.scene.add(this.ground);
  }

  /** Corners of the hexes at the edge and of high ones, and where heads of figures there are: the rest lies between. */
  private corners(): Vector3[] {
    const outside = ({ hex, height }: Field) =>
      height > 0 || neighbours(hex).some((next) => !this.map.has(hexKey(next)));
    return [...this.map.values()].filter(outside).flatMap(({ hex, height }) => {
      const middle = spaceAt(hex, height);
      const around = rim().map(([x, z]) => new Vector3(middle.x + x, middle.y, middle.z + z));
      return [...around, new Vector3(middle.x, middle.y + 2.6, middle.z)];
    });
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.renderer.setSize(width, height);
    this.eye.resize({ width, height });
    this.eye.fit(this.corners());
  }

  present(picture: BattlePicture): void {
    const before = this.picture;
    this.picture = picture;
    if (picture.battle.board !== before.battle.board) {
      this.map = fieldsOf(picture.battle);
      this.lay();
    }
    this.drawMarks();
    const active = this.active();
    if (active && picture.battle.active !== before.battle.active)
      this.eye.lookAt(this.middleOf(active), 0.42);
  }

  /** Called for every picture of the screen. */
  update(passed: number): void {
    this.options.onTick(passed);
    this.clock += passed;
    this.waited += passed;
    const still = this.options.still();
    const moved = this.eye.update(passed, still);
    if (!moved && !this.picture.motion && this.waited < CALM_PICTURE) return;
    const { battle, motion } = this.picture;
    this.squads.draw(this.picture, this.waited, still);
    this.waited = 0;
    this.things.show(battle, motion);
    const shake = this.effects.show(motion, !this.squads.reachesOut(this.picture));
    if (shake !== 0 || moved) this.eye.place(shake);
    this.labels.float(
      (motion?.labels ?? []).map(({ hex, text }) => {
        const place = this.middleOf(hex);
        return { text, at: this.eye.screenOf(place.setY(place.y + 2.9 + 1.1 * (motion?.rise ?? 0))) };
      }),
    );
    this.pointAt(motion ? null : this.active(), still);
    this.renderer.render(this.scene, this.eye.camera);
  }

  private pointAt(hex: Hex | null, still: boolean): void {
    this.arrow.visible = hex !== null;
    if (!hex) return;
    this.arrow.position.copy(this.middleOf(hex));
    this.arrow.position.y +=
      this.squads.topOf(this.picture) + 1 + (still ? 0 : 0.18 * Math.sin(this.clock / 240));
    this.arrow.rotation.y = still ? 0 : this.clock / 700;
  }

  active(): Hex | null {
    const { battle } = this.picture;
    return (!battle.winner && battle.squads.find(({ id }) => id === battle.active)?.hex) || null;
  }

  /** Where the keys start from. */
  cursor(): Hex | null {
    return this.picture.chosen ?? this.active();
  }

  readonly heightOf = (hex: Hex): number => this.map.get(hexKey(hex))?.height ?? 0;
  middleOf(hex: Hex): Vector3 {
    return spaceAt(hex, this.heightOf(hex));
  }

  /** The field under a point of the screen: a figure in front of it counts more than the ground behind. */
  fieldAt(point: Point): Field | null {
    const standing = this.picture.battle.squads
      .filter(({ health }) => health > 0)
      .filter(({ hex }) => this.isOnFigure(hex, point))
      // The one further to the front covers the others
      .sort((a, b) => this.depthOf(a.hex) - this.depthOf(b.hex));
    const [front] = standing;
    if (front) return this.map.get(hexKey(front.hex)) ?? null;
    for (let height = 3; height >= 0; height--) {
      const place = this.eye.groundAt(point, height * STEP);
      const field = place && this.map.get(hexKey(hexOn(underneath(place))));
      if (field?.height === height) return field;
    }
    return null;
  }

  private depthOf(hex: Hex): number {
    return this.middleOf(hex).distanceTo(this.eye.camera.position);
  }

  isOnFigure(hex: Hex, { x, y }: Point): boolean {
    const place = this.middleOf(hex);
    const foot = this.eye.screenOf(place);
    const top = this.eye.screenOf(place.setY(place.y + 2.2));
    const high = foot.y - top.y;
    return Math.abs(x - foot.x) < 0.3 * high && y < foot.y + 0.1 * high && y > top.y;
  }

  hover(field: Field | null): void {
    const hex = field?.hex ?? null;
    if (hex === this.hovered || (hex && this.hovered && sameHex(hex, this.hovered))) return;
    this.hovered = hex;
    this.drawMarks();
    this.options.onPoint(hex);
  }

  private drawMarks(): void {
    const { marks } = this;
    const { battle, targets, chosen, reach, preview, motion } = this.picture;
    const { accent, text, highlight } = this.options.theme.colours;
    const factionColour = (id: string) => this.options.theme.factions[id]?.colour ?? accent;
    marks.clear();
    for (const [key, { side }] of Object.entries(battle.barriers)) {
      const hex = battle.board[key as HexKey]?.hex;
      if (hex) marks.ring(hex, factionColour(battle.sides[side]), 0.9, 0.55, 0.9);
    }
    const taken = new Set([
      ...battle.squads.filter(({ health }) => health > 0).map(({ hex }) => hexKey(hex)),
      ...Object.keys(battle.obstacles),
    ]);
    for (const hex of targets) {
      if (taken.has(hexKey(hex))) marks.ring(hex, accent, 1, 0.8, 0.96);
      else {
        marks.tile(hex, text, 0.22);
        marks.ring(hex, text, 0.85, 0.8, 0.86);
      }
    }
    if (reach) {
      for (const hex of reach.moves) marks.tile(hex, factionColour(reach.faction), 0.4);
      marks.border(reach.strikes, text);
    }
    for (const hex of preview?.area ?? motion?.area ?? []) marks.tile(hex, accent, 0.45, 0.96);
    const active = motion ? null : this.active();
    if (active) marks.ring(active, highlight, 1, 0.84, 0.97);
    if (this.hovered) marks.ring(this.hovered, text, 0.6, 0.92, 0.97);
    if (chosen) {
      marks.tile(chosen, accent, 0.3);
      marks.ring(chosen, accent, 1, 0.82, 0.97);
    }
    for (const { hexes } of preview?.paths ?? []) marks.way(hexes, accent);
    for (const hexes of preview?.rolls ?? []) marks.way(hexes, accent);
  }

  close(): void {
    this.squads.close();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.labels.element.remove();
  }
}

/** Lighter in the middle, so that the field seems to float in front of something. */
function skyOf(colour: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const brush = canvas.getContext("2d");
  if (brush) {
    const light = `#${new Color(colour).lerp(new Color("#8fb4ff"), 0.28).getHexString()}`;
    const dark = `#${new Color(colour).multiplyScalar(0.55).getHexString()}`;
    const glow = brush.createRadialGradient(128, 90, 10, 128, 110, 190);
    glow.addColorStop(0, light);
    glow.addColorStop(0.55, colour);
    glow.addColorStop(1, dark);
    brush.fillStyle = glow;
    brush.fillRect(0, 0, 256, 256);
  }
  const sky = new CanvasTexture(canvas);
  sky.colorSpace = SRGBColorSpace;
  return sky;
}

function fieldsOf(battle: BattleState): FieldMap {
  return new Map(Object.entries(battle.board) as [HexKey, Field][]);
}
