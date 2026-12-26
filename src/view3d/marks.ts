// What lies on the ground while somebody chooses: goals, reach, ways, struck hexes, barriers. Built anew with each picture.
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";
import { type Hex, type HexKey, hexKey } from "../core/hex.ts";
import type { Colour, Theme } from "../story/types.ts";
import { circlePlaces } from "../view/after.ts";
import type { BattlePicture } from "../view/BattleScene.ts";
import { FIRE } from "../view/fire.ts";
import { rimOf } from "../view/hexLayout.ts";
import { rim, spaceAt } from "./space.ts";

/** Seen on every ground. Whose trap it is says the ring around it. */
const STEEL: Colour = "#e6e0d2";
/** Just above the ground, or both would flicker. */
const LIFT = 0.035;

export class Marks {
  readonly group = new Group();
  private readonly heightOf: (hex: Hex) => number;
  private readonly materials = new Map<string, MeshBasicMaterial>();

  constructor(heightOf: (hex: Hex) => number) {
    this.heightOf = heightOf;
  }

  clear(): void {
    for (const child of this.group.children) if (child instanceof Mesh) child.geometry.dispose();
    this.group.clear();
  }

  /** A filled hex. */
  tile(hex: Hex, colour: Colour, alpha: number, scale = 0.86): void {
    const corners = this.cornersOf(hex, scale);
    this.add(
      [0, 1, 2, 3].flatMap((at) => [corners[0], corners[at + 1], corners[at + 2]]),
      colour,
      alpha,
    );
  }

  /** Only its edge. `from`, `to`: how far out it begins and ends. */
  ring(hex: Hex, colour: Colour, alpha = 1, from = 0.78, to = 0.88): void {
    const [inner, outer] = [this.cornersOf(hex, from, 2), this.cornersOf(hex, to, 2)];
    this.add(
      inner.flatMap((corner, at) => {
        const next = (at + 1) % 6;
        return [corner, outer[at], outer[next], corner, outer[next], inner[next]];
      }),
      colour,
      alpha,
    );
  }

  /** A trap: teeth around the middle, pointing at each other. */
  teeth(hex: Hex, colour: Colour): void {
    this.tile(hex, "#1b1410", 0.85, 0.7);
    this.ring(hex, colour, 1, 0.68, 0.82);
    const [outer, inner] = [this.cornersOf(hex, 0.66, 3), this.cornersOf(hex, 0.22, 8)];
    this.add(
      outer.flatMap((corner, at) => {
        const next = outer[(at + 1) % 6];
        return next ? [corner, next, inner[at]?.clone().lerp(inner[(at + 1) % 6] ?? corner, 0.5)] : [];
      }),
      STEEL,
      1,
    );
  }

  /** One line around all of them. */
  border(hexes: readonly Hex[], colour: Colour): void {
    this.add(
      rimOf(hexes).flatMap(({ hex, edge }) => {
        const [inner, outer] = [this.cornersOf(hex, 0.9, 3), this.cornersOf(hex, 0.99, 3)];
        const next = (edge + 1) % 6;
        return [inner[edge], outer[edge], outer[next], inner[edge], outer[next], inner[next]];
      }),
      colour,
      0.95,
    );
  }

  /** From hex to hex, with a point at the end. */
  way(hexes: readonly Hex[], colour: Colour): void {
    const places = hexes.map((hex) => spaceAt(hex, this.heightOf(hex)).setY(this.heightAt(hex) + 4 * LIFT));
    places.slice(1).forEach((to, index) => {
      const from = places[index];
      if (!from) return;
      const last = index === places.length - 2;
      const along = to.clone().sub(from).setY(0).normalize();
      const side = new Vector3(-along.z, 0, along.x);
      const end = last ? to.clone().addScaledVector(along, -0.55) : to;
      const at = (place: Vector3, by: number) => place.clone().addScaledVector(side, by);
      this.add(
        [at(from, 0.11), at(end, 0.11), at(end, -0.11), at(from, 0.11), at(end, -0.11), at(from, -0.11)],
        colour,
        1,
      );
      if (last) this.add([at(end, 0.36), to, at(end, -0.36)], colour, 1);
    });
  }

  private heightAt(hex: Hex): number {
    return spaceAt(hex, this.heightOf(hex)).y;
  }

  private cornersOf(hex: Hex, scale: number, layer = 1): Vector3[] {
    const middle = spaceAt(hex, this.heightOf(hex));
    return rim(scale).map(([x, z]) => new Vector3(middle.x + x, middle.y + LIFT * layer, middle.z + z));
  }

  private add(corners: readonly (Vector3 | undefined)[], colour: Colour, alpha: number): void {
    const geometry = new BufferGeometry();
    const places = corners.flatMap((corner) => (corner ? [corner.x, corner.y, corner.z] : [0, 0, 0]));
    geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
    const key = `${colour} ${alpha}`;
    const material =
      this.materials.get(key) ??
      new MeshBasicMaterial({
        ...{ color: new Color(colour), transparent: true, opacity: alpha },
        ...{ side: DoubleSide, depthWrite: false, toneMapped: false, fog: false },
      });
    this.materials.set(key, material);
    this.group.add(new Mesh(geometry, material));
  }
}

/** Everything that a picture marks: where one can go, whom one can hit, what a choice would do. */
export function markPicture(
  marks: Marks,
  picture: BattlePicture,
  theme: Theme,
  { active, hovered }: { readonly active: Hex | null; readonly hovered: Hex | null },
): void {
  const { battle, targets, chosen, reach, preview, motion, closing = [], landings = [] } = picture;
  const { accent, text, highlight } = theme.colours;
  const factionColour = (id: string) => theme.factions[id]?.colour ?? accent;
  marks.clear();
  // Smaller than burning ground: this is only what is about to come
  for (const hex of closing) marks.ring(hex, FIRE, 0.75, 0.5, 0.72);
  for (const { hex, faction } of landings) {
    marks.tile(hex, factionColour(faction), 0.35, 0.5);
    marks.ring(hex, factionColour(faction), 0.95, 0.62, 0.78);
  }
  for (const { hexes, holder } of circlePlaces(battle)) {
    for (const hex of hexes) marks.tile(hex, holder ? factionColour(battle.sides[holder]) : text, 0.16, 0.97);
    marks.border(hexes, holder ? factionColour(battle.sides[holder]) : highlight);
  }
  for (const key of Object.keys(battle.fires)) {
    const hex = battle.board[key as HexKey]?.hex;
    if (hex) marks.tile(hex, FIRE, 0.38, 0.93);
  }
  for (const [key, { side }] of Object.entries(battle.barriers)) {
    const hex = battle.board[key as HexKey]?.hex;
    if (hex) marks.ring(hex, factionColour(battle.sides[side]), 0.9, 0.55, 0.9);
  }
  for (const [key, { side }] of Object.entries(battle.traps)) {
    const hex = battle.board[key as HexKey]?.hex;
    if (hex) marks.teeth(hex, factionColour(battle.sides[side]));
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
  if (active) marks.ring(active, highlight, 1, 0.84, 0.97);
  if (hovered) marks.ring(hovered, text, 0.6, 0.92, 0.97);
  if (chosen) {
    marks.tile(chosen, accent, 0.3);
    marks.ring(chosen, accent, 1, 0.82, 0.97);
  }
  for (const { hexes } of preview?.paths ?? []) marks.way(hexes, accent);
  for (const hexes of preview?.rolls ?? []) marks.way(hexes, accent);
}
