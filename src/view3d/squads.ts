// The figures of all squads: where they stand, where they look and what they do, plus their numbers.
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, type Vector3 } from "three";
import type { BattleState, Squad, SquadId } from "../core/battle/state.ts";
import type { Hex } from "../core/hex.ts";
import { kindOf } from "../core/rules.ts";
import type { ClipName } from "../story/figure.ts";
import type { ModelsLook, MoveDef } from "../story/model.ts";
import type { Colour, Theme } from "../story/types.ts";
import type { BattlePicture } from "../view/BattleScene.ts";
import { type Act, flagOf, IMPACT } from "../view/beats.ts";
import { headingTo, headingToNearest, turnTowards } from "../view/figures/facing.ts";
import { type Point, type Spot, spotOf } from "../view/hexLayout.ts";
import type { UnitLooks } from "../view/tokens.ts";
import { Figure } from "./figure.ts";
import { Flags } from "./flag.ts";
import { Geometries } from "./geometries.ts";
import type { Kit, KitClip } from "./kit.ts";
import type { Labels } from "./labels.ts";
import { contactOf } from "./light.ts";
import { chance } from "./paint.ts";
import { spaceOf } from "./space.ts";
import { tagText } from "./tags.ts";
import { type Edge, TRACES, Trail } from "./trail.ts";

/** Of a round of steps for each hex. */
const STRIDE = 0.45;
/** Above the ground, where the numbers are. */
const TAG = 2.75;
/** The streak behind a weapon: how much of a beat it goes back, and from when to when it is seen. */
const STREAK = { back: 0.13, from: 0.25, to: 0.6 };
/** Somebody who only stands there looks around: how far, in radians, and how often, in milliseconds. */
const GLANCE = { far: 0.55, every: 5200 };
const REPEATS: ReadonlySet<ClipName> = new Set<ClipName>(["idle", "move", "win", "lose"]);
/** Where a story has nothing for a movement. */
const INSTEAD: Partial<Record<ClipName, ClipName>> = { shoot: "strike", cast: "strike", kick: "strike" };

type Standing = {
  readonly figure: Figure;
  readonly foot: Group;
  readonly model: string;
  heading: number | null;
};

export type SquadsOptions = {
  readonly kit: Kit;
  readonly look: ModelsLook;
  readonly theme: Theme;
  readonly units: UnitLooks;
  readonly labels: Labels;
  readonly heightOf: (hex: Hex) => number;
  readonly screenOf: (place: Vector3) => Point;
  /** From where the field is seen, in radians. */
  readonly angle: () => number;
};

export class Squads {
  readonly group = new Group();
  private readonly options: SquadsOptions;
  private readonly geometries: Geometries;
  private readonly standing = new Map<SquadId, Standing>();
  private readonly ghosts = new Map<SquadId, Standing>();
  private readonly trail = new Trail();
  private readonly flags = new Flags();
  private clock = 0;

  constructor(options: SquadsOptions) {
    this.options = options;
    this.geometries = new Geometries(options.kit, options.look);
    this.group.add(this.trail.mesh, this.flags.group);
  }

  draw(picture: BattlePicture, passed: number, still: boolean): void {
    this.clock += still ? 0 : passed;
    this.trail.show([], 0);
    this.flags.wave(this.clock);
    const { battle, motion, preview } = picture;
    const health = new Map(preview?.health.map((one) => [one.squad, one]));
    battle.squads.forEach((squad, index) => {
      const moving = motion?.squads.get(squad.id);
      const spot = this.spotNow(picture, squad);
      if (squad.health <= 0 && !moving) {
        this.hide(squad.id);
        return;
      }
      const one = this.figureOf(battle, squad, this.standing);
      const act = motion?.acts.get(squad.id) ?? null;
      const place = spaceOf(spot);
      one.figure.body.visible = true;
      one.figure.body.position.copy(place);
      this.flags.show(squad.id, place, flagOf(battle, motion, squad), this.options.angle());
      one.foot.visible = squad.health > 0 || act?.clip !== "fall";
      one.foot.position.copy(place).setY(place.y + 0.05);
      const goal = act?.towards
        ? headingTo(spot, act.towards)
        : act?.clip === "move" && motion
          ? this.wayOf(one, place)
          : this.nearest(picture, squad, spot, one.heading);
      if (goal !== null) {
        one.heading = still || one.heading === null ? goal : turnTowards(one.heading, goal, passed);
      }
      one.figure.body.rotation.y = Math.PI / 2 - (one.heading ?? 0);
      this.act(one, battle, squad, act, index, still ? 0 : passed);
      const alpha = moving?.alpha ?? 1;
      one.figure.fade(alpha);
      const struck = act?.clip === "hurt" ? Math.max(0, 1 - act.time * 3) : 0;
      one.figure.material.emissive.setRGB(0.9 * struck, 0.35 * struck, 0.25 * struck);
      const { labels, screenOf } = this.options;
      const shown = squad.health > 0 && spot.height >= 0;
      labels.tag(squad.id, shown ? screenOf(place.setY(place.y + this.topOver(squad.unit))) : null, () =>
        tagText(this.options, picture, squad, health.get(squad.id) ?? null),
      );
    });
    this.drawGhosts(picture);
  }

  /** Above the ground, where the numbers of a unit are: a colossus is taller than others. */
  private topOver(unit: string): number {
    const [, high] = this.options.look.figures[`unit.${kindOf(unit)}`]?.size ?? [1, 1];
    return TAG * Math.max(1, high * 0.94);
  }

  topOf({ battle }: Pick<BattlePicture, "battle">): number {
    const active = battle.squads.find(({ id }) => id === battle.active);
    return active ? this.topOver(active.unit) : TAG;
  }

  /** Whether whoever is striking just now does it with something long in the hand. */
  reachesOut({ battle, motion }: Pick<BattlePicture, "battle" | "motion">): boolean {
    for (const [id, { clip }] of motion?.acts ?? []) {
      const unit = clip === "shoot" && battle.squads.find((squad) => squad.id === id)?.unit;
      if (unit) return this.options.look.figures[`unit.${kindOf(unit)}`]?.reach === true;
    }
    return false;
  }

  /** What shines on all of them. */
  halos(): ReturnType<Figure["lights"]> {
    return [...this.standing.values()]
      .filter(({ figure }) => figure.body.visible && figure.material.opacity === 1)
      .flatMap(({ figure }) => figure.lights());
  }

  private hide(id: SquadId): void {
    this.flags.hide(id);
    const one = this.standing.get(id);
    if (one) {
      one.figure.body.visible = false;
      one.foot.visible = false;
    }
    this.options.labels.tag(id, null, () => {
      throw new Error("Nobody is there");
    });
  }

  /** Where squads would stand after the chosen command. */
  private drawGhosts({ battle, preview }: BattlePicture): void {
    for (const { figure, foot } of this.ghosts.values()) {
      figure.body.visible = false;
      foot.visible = false;
    }
    for (const { squad: id, hexes } of preview?.paths ?? []) {
      const squad = battle.squads.find((other) => other.id === id);
      const goal = hexes.at(-1);
      if (!squad || !goal) continue;
      const ghost = this.figureOf(battle, squad, this.ghosts);
      ghost.figure.body.visible = true;
      ghost.figure.body.position.copy(spaceOf(spotOf(goal, this.options.heightOf(goal))));
      ghost.figure.body.rotation.y = Math.PI / 2 - (this.standing.get(id)?.heading ?? 0);
      ghost.figure.fade(0.55);
      const { name, clip } = this.clipOf(ghost.model, "idle");
      if (clip) ghost.figure.pose(name.clip, clip, 0, 0);
    }
  }

  private act(
    one: Standing,
    battle: BattleState,
    squad: Squad,
    act: Act | null,
    index: number,
    passed: number,
  ) {
    const { winner } = battle;
    const rest = winner ? (winner === squad.side ? "win" : "lose") : "idle";
    const kind = act?.clip ?? rest;
    const { name, clip } = this.clipOf(one.model, kind);
    if (!clip) return;
    let time: number;
    if (!act) time = passed === 0 ? 0 : this.clock / 1000 / clip.seconds + index * 0.37;
    else if (kind === "move") time = act.time * STRIDE;
    else time = kind === "hurt" || kind === "fall" ? act.time : landing(act.time, name.hit ?? 0.5);
    if (kind === "strike" && act) this.streak(one.figure, name, clip, act.time);
    one.figure.pose(name.clip, clip, REPEATS.has(kind) ? time - Math.floor(time) : time, passed);
    if (kind === "idle") one.figure.look(glanceAt(this.clock, index));
  }

  private streak(figure: Figure, name: MoveDef, clip: KitClip, now: number): void {
    // Fists leave nothing behind
    if (now < STREAK.from || now > STREAK.to || name.clip.startsWith("Unarmed")) return;
    const edges = Array.from({ length: TRACES }, (_, index): Edge | null =>
      figure.edgeAt(
        clip,
        landing(Math.max(STREAK.from, now - (STREAK.back * index) / (TRACES - 1)), name.hit ?? 0.5),
      ),
    ).flatMap((edge) => edge ?? []);
    this.trail.show(edges, Math.min(1, (now - STREAK.from) / 0.07, (STREAK.to - now) / 0.2));
  }

  private clipOf(model: string, kind: ClipName) {
    const { look, kit } = this.options;
    const own = look.figures[model]?.moves ?? {};
    const other = INSTEAD[kind];
    const name: MoveDef = own[kind] ??
      look.moves[kind] ??
      (other && (own[other] ?? look.moves[other])) ??
      look.moves.idle ?? { clip: "" };
    return { name, clip: kit.clips.get(name.clip) };
  }

  private figureOf(battle: BattleState, squad: Squad, among: Map<SquadId, Standing>): Standing {
    const model = `unit.${kindOf(squad.unit)}`;
    const before = among.get(squad.id);
    if (before?.model === model) return before;
    const { kit, look, theme } = this.options;
    const colour = theme.factions[battle.sides[squad.side]]?.colour ?? theme.colours.muted;
    const def = look.figures[model];
    if (!def) throw new Error(`There is no model for "${model}"`);
    const figure = new Figure(kit, this.geometries.of(model, colour), def);
    const foot = footOf(colour, squad.side === "attacker", theme.colours.text, def.size?.[0] ?? 1);
    this.group.add(figure.body, foot);
    const one = { figure, foot, model, heading: null };
    among.set(squad.id, one);
    return one;
  }

  private spotNow({ motion }: Pick<BattlePicture, "motion">, { id, hex }: Squad): Spot {
    return motion?.squads.get(id)?.at ?? spotOf(hex, this.options.heightOf(hex));
  }

  /** Whoever walks looks where it is going. */
  private readonly places = new WeakMap<Standing, Vector3>();
  private wayOf(one: Standing, place: Vector3): number | null {
    const before = this.places.get(one);
    this.places.set(one, place.clone());
    if (!before) return null;
    const [x, z] = [place.x - before.x, place.z - before.z];
    const far = Math.hypot(x, z);
    return far < 0.001 || far > 2 ? null : Math.atan2(z, x);
  }

  private nearest(picture: BattlePicture, squad: Squad, spot: Spot, heading: number | null): number | null {
    const enemies = picture.battle.squads.filter(({ side, health }) => side !== squad.side && health > 0);
    return headingToNearest(
      spot,
      enemies.map((enemy) => this.spotNow(picture, enemy)),
      heading,
    );
  }

  close(): void {
    for (const { figure } of [...this.standing.values(), ...this.ghosts.values()]) figure.close();
    this.geometries.close();
    this.trail.close();
    this.flags.close();
  }
}

/** Most of the time straight ahead, now and then to one side, everybody in their own time. */
export function glanceAt(clock: number, index: number): number {
  const part = clock / GLANCE.every + index * 0.61;
  const [round, now] = [Math.floor(part), part - Math.floor(part)];
  const side = chance(round, index, 21) - 0.5;
  // Every second time nothing
  if (Math.abs(side) < 0.25 || now > 0.5) return 0;
  const there = Math.min(1, now / 0.1, (0.5 - now) / 0.1);
  return Math.sign(side) * GLANCE.far * there * there * (3 - 2 * there);
}

/** From the time of the beat to that of the clip, so that the blow lands in both at once. */
function landing(time: number, hit: number): number {
  return time < IMPACT ? (time / IMPACT) * hit : hit + ((time - IMPACT) / (1 - IMPACT)) * (1 - hit);
}

/** Round for one side, six corners for the other: not only the colour tells them apart. */
function footOf(colour: Colour, round: boolean, light: Colour, wide: number): Group {
  const foot = new Group();
  const corners = round ? 36 : 6;
  const flat = (paint: Colour, alpha: number) =>
    new MeshBasicMaterial({ color: paint, transparent: true, opacity: alpha, depthWrite: false, fog: false });
  foot.add(
    new Mesh(new CircleGeometry(0.84, corners).rotateX(-Math.PI / 2), flat(colour, 0.45)),
    new Mesh(new RingGeometry(0.84, 0.98, corners).rotateX(-Math.PI / 2), flat(colour, 1)),
    new Mesh(new RingGeometry(0.98, 1.03, corners).rotateX(-Math.PI / 2), flat(light, 0.9)),
    contactOf(0.8 * wide, 0.8 * wide),
  );
  return foot;
}
