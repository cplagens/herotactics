// What flies and what goes off. Everything follows from how far a moment is, so it can be skipped and repeated.
import {
  AdditiveBlending,
  CapsuleGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  RingGeometry,
  Vector3,
} from "three";
import { sightNow } from "../core/battle/mist.ts";
import { type BattleState, isStanding } from "../core/battle/state.ts";
import type { Hex, HexKey } from "../core/hex.ts";
import { kindOf } from "../core/rules.ts";
import type { EffectCue, EffectsLook, PuffDef, ShotDef } from "../story/effect.ts";
import { type Beat, type Frame, IMPACT } from "../view/beats.ts";
import { type Moment, momentsOf } from "../view/moments.ts";
import { type Flows, flowOf } from "./currents.ts";
import { driftAt, lengthOf, type Particle, Particles, puffAt, towardsOf } from "./particles.ts";
import { spaceAt, spaceOf } from "./space.ts";

/** A blast reaches its neighbours: so far goes the wave. */
const REACH = 3.4;
/** How high a shot flies. */
const CHEST = 1.25;
const BOLT: ShotDef = { colour: "#ffe6a0", size: [0.14, 0.9], glows: true };

type Burst = { readonly group: Group; readonly flash: Mesh; readonly wave: Mesh };

export type Scenery = {
  readonly battle: BattleState;
  readonly frame: Frame | null;
  /** Whether a shot is something in the air. */
  readonly flies: boolean;
  /** Milliseconds, stands still if nothing should move by itself. */
  readonly clock: number;
  /** What shines on the figures, and where. */
  readonly halos: readonly { readonly at: Vector3; readonly halo: Particle }[];
};

export type EffectsOptions = {
  readonly look: EffectsLook | null;
  readonly flows: Flows;
  readonly heightOf: (hex: Hex) => number;
  /** What hangs in the air over the whole field, and how far that goes. */
  readonly air: readonly PuffDef[];
  readonly middle: Vector3;
  readonly radius: number;
};

export class Effects {
  readonly group = new Group();
  /** Of all particles. */
  share = 1;
  private readonly options: EffectsOptions;
  private readonly shot: Mesh<CapsuleGeometry, MeshBasicMaterial>;
  /** Always there: another light would make three.js build all materials anew. */
  private readonly light = new PointLight("#ffb050", 0, 16, 1.4);
  private readonly bursts: Burst[] = [];
  private readonly particles = new Particles();
  private readonly moments = new WeakMap<Beat, readonly Moment[]>();
  private last: Vector3 | null = null;

  constructor(options: EffectsOptions) {
    this.options = options;
    this.shot = new Mesh(new CapsuleGeometry(0.5, 1, 3, 10), new MeshBasicMaterial());
    this.shot.visible = false;
    this.group.add(this.shot, this.light, this.particles.points);
  }

  /** Returns how much the ground trembles. */
  show(scenery: Scenery): number {
    const { frame, flies, halos } = scenery;
    this.fly(flies ? frame : null);
    this.particles.begin();
    this.linger(scenery);
    if (frame) this.erupt(frame, flies);
    for (const { at, halo } of halos) this.particles.add(halo, at);
    this.particles.end();
    return this.blast(frame);
  }

  private blast(frame: Frame | null): number {
    const bursts = frame?.bursts ?? [];
    let shake = 0;
    this.light.intensity = 0;
    bursts.forEach(({ at, part }, index) => {
      const burst = this.bursts[index] ?? this.create();
      this.bursts[index] = burst;
      const place = spaceOf(at);
      explode(burst, place, part);
      this.light.position.copy(place).setY(place.y + 2);
      this.light.intensity = 120 * (1 - part) ** 3;
      shake = Math.max(shake, 0.16 * (1 - part) ** 3 * Math.sin(part * 70));
    });
    for (const { group } of this.bursts.slice(bursts.length)) group.visible = false;
    return shake;
  }

  /** What belongs to the moments of a beat. */
  private erupt({ beat, time }: Frame, flies: boolean): void {
    const { look } = this.options;
    if (!look) return;
    const moments = this.moments.get(beat) ?? momentsOf(beat);
    this.moments.set(beat, moments);
    const now = time * beat.duration;
    moments.forEach((moment, seed) => {
      const { cue, unit, spots, other } = moment;
      const begin = moment.at * beat.duration;
      const defs = defsOf(look, cue, unit);
      if (!defs || now < begin || (cue === "fly" && !flies)) return;
      const inFlight = cue === "fly" ? IMPACT * beat.duration : 0;
      const left = beat.duration - begin - inFlight;
      // All of it is over when the beat is, or it would be cut off
      const squeeze = Math.max(1, Math.max(...defs.map((def) => lengthOf(def))) / Math.max(1, left));
      for (const spot of spots) {
        const place = spaceOf(spot);
        const start = other && spaceOf(other);
        const way =
          inFlight > 0 && start
            ? { from: start.clone().sub(place).toArray(), time: inFlight * squeeze }
            : undefined;
        const source = {
          seed,
          ...(start && { towards: cue === "shoot" ? towardsOf(place, start) : towardsOf(start, place) }),
          ...(way && { way }),
        };
        for (const def of defs) this.addAll(puffAt(def, (now - begin) * squeeze, source, this.share), place);
      }
    });
  }

  /** What is there all the time. */
  private linger({ battle, frame, clock }: Scenery): void {
    const { look, heightOf, air, middle, radius, flows } = this.options;
    const misty = Number.isFinite(sightNow(battle));
    for (const def of misty ? [...air, ...(look?.mist ?? [])] : air) {
      const [wide, high] = def.from ?? [1, 0];
      this.addAll(driftAt({ ...def, from: [wide * radius, high] }, clock, {}, this.share), middle);
    }
    if (!look) return;
    const drift = (
      defs: readonly PuffDef[] | undefined,
      place: Vector3,
      seed: number,
      towards: readonly [number, number] = [0, 0],
    ) => {
      for (const def of defs ?? []) this.addAll(driftAt(def, clock, { seed, towards }, this.share), place);
    };
    battle.squads.forEach((squad, index) => {
      if (!isStanding(squad) || (!squad.poison && squad.shield <= 0)) return;
      const at = frame?.squads.get(squad.id)?.at;
      const place = at ? spaceOf(at) : spaceAt(squad.hex, heightOf(squad.hex));
      if (squad.poison) drift(look.poisoned, place, index);
      if (squad.shield > 0) drift(look.shielded, place, index);
    });
    for (const key of Object.keys(battle.fires)) {
      const hex = battle.board[key as HexKey]?.hex;
      if (hex) drift(look.burning, spaceAt(hex, heightOf(hex)), hex.q * 17 + hex.r);
    }
    if (look.grounds) {
      for (const { hex, terrain } of Object.values(battle.board)) {
        const to = flows.get(terrain);
        const way = to === undefined ? undefined : flowOf(hex, to);
        drift(look.grounds[terrain], spaceAt(hex, heightOf(hex)), hex.q * 23 + hex.r, way);
      }
    }
    const rolls = frame?.rolling;
    for (const [key, id] of Object.entries(battle.obstacles)) {
      const hex = battle.board[key as HexKey]?.hex;
      if (!hex || (rolls && rolls.from.q === hex.q && rolls.from.r === hex.r)) continue;
      drift(look.obstacles?.[id], spaceAt(hex, heightOf(hex)), hex.q * 31 + hex.r);
    }
  }

  private addAll(particles: readonly Particle[], at: Vector3): void {
    for (const particle of particles) this.particles.add(particle, at);
  }

  private fly(frame: Frame | null): void {
    const { shot } = this;
    if (!frame?.shot) {
      shot.visible = false;
      this.last = null;
      return;
    }
    const at = spaceOf(frame.shot);
    at.y += CHEST;
    const way = this.last ? at.clone().sub(this.last) : null;
    // Without a direction it would point upwards for a moment
    shot.visible = way !== null && way.lengthSq() > 0;
    if (way && shot.visible) shot.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way.normalize());
    shot.position.copy(at);
    this.last = at;
    const { events, before } = frame.beat;
    const [lead] = events;
    const by = lead && "squad" in lead && before.squads.find(({ id }) => id === lead.squad)?.unit;
    const { colour, size, glows } = (by && this.options.look?.shots?.[kindOf(by)]) || BOLT;
    // The capsule is 1 wide and 2 long
    shot.scale.set(size[0], size[1] / 2, size[0]);
    shot.material.color.set(colour);
    // Light and not a thing in the light. Adding it to the ground would turn every colour white
    shot.material.toneMapped = !glows;
  }

  private create(): Burst {
    const group = new Group();
    const flash = new Mesh(new IcosahedronGeometry(1, 2), glowing("#ffd27a"));
    const wave = new Mesh(new RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), glowing("#ffb45a"));
    group.add(flash, wave);
    this.group.add(group);
    return { group, flash, wave };
  }

  close(): void {
    this.particles.close();
  }
}

export function defsOf(look: EffectsLook, cue: EffectCue, unit: string | null): readonly PuffDef[] | null {
  return (unit !== null && look.units?.[unit]?.[cue]) || look.cues[cue] || null;
}

function explode({ group, flash, wave }: Burst, place: Vector3, part: number): void {
  group.visible = part < 1;
  group.position.copy(place).setY(place.y + 0.4);
  const out = 1 - (1 - part) ** 3;
  flash.scale.setScalar(0.4 + 1.9 * out);
  fade(flash, Math.max(0, 1 - part * 2.2));
  wave.scale.setScalar(0.3 + REACH * out);
  fade(wave, 0.8 * (1 - part));
}

function glowing(colour: string): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ color: new Color(colour), transparent: true, depthWrite: false });
  material.blending = AdditiveBlending;
  return material;
}

function fade({ material }: Mesh, alpha: number): void {
  if (material instanceof MeshBasicMaterial) material.opacity = alpha;
}
