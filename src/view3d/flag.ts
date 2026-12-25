// The white flag of whoever has given up: high enough to be seen over all heads, turned towards whoever watches.
import {
  BufferAttribute,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Vector3,
} from "three";

/** Above the ground, and how thick the pole is. */
const POLE = { high: 4.3, thick: 0.05 };
const CLOTH = { wide: 1.35, high: 0.85, parts: 8 };
/** Beside the figure and a little behind it, so that it covers neither face nor health. */
const BESIDE = { right: 0.75, back: 0.35 };
/** Milliseconds: one wave after the other. */
const WAVE = 260;

/** How far the cloth is blown out of its plane, `along` from 0 at the pole to 1. Fast at the pole: nothing. */
export const wavesAt = (along: number, clock: number): number =>
  0.16 * along * Math.sin(along * 5 - clock / WAVE);

export class Flags {
  readonly group = new Group();
  private readonly pole = new CylinderGeometry(POLE.thick, POLE.thick, POLE.high, 6).translate(
    0,
    POLE.high / 2,
    0,
  );
  // One cloth for all: they stand in the same wind
  private readonly cloth = new PlaneGeometry(CLOTH.wide, CLOTH.high, CLOTH.parts, 1).translate(
    CLOTH.wide / 2,
    POLE.high - CLOTH.high / 2,
    0,
  );
  private readonly wood = new MeshBasicMaterial({ color: "#4a3626", fog: false });
  // Without light and shade: white in every mood of a board
  private readonly white = new MeshBasicMaterial({
    ...{ color: "#ffffff", side: DoubleSide, toneMapped: false, fog: false, vertexColors: true },
  });
  private readonly standing = new Map<string, Group>();

  constructor() {
    this.cloth.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(this.cloth.getAttribute("position").count * 3), 3),
    );
  }

  /** `part`: from 0 to 1, how far it is up. `angle`: from where the field is seen. */
  show(id: string, place: Vector3, part: number, angle: number): void {
    let flag = this.standing.get(id);
    if (!flag) {
      if (part <= 0) return;
      flag = new Group();
      flag.add(new Mesh(this.pole, this.wood), new Mesh(this.cloth, this.white));
      this.standing.set(id, flag);
      this.group.add(flag);
    }
    flag.visible = part > 0;
    if (!flag.visible) return;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    flag.position.set(
      place.x + BESIDE.right * cos - BESIDE.back * sin,
      place.y,
      place.z - BESIDE.right * sin - BESIDE.back * cos,
    );
    flag.rotation.y = angle;
    flag.scale.y = part;
  }

  hide(id: string): void {
    const flag = this.standing.get(id);
    if (flag) flag.visible = false;
  }

  wave(clock: number): void {
    if (![...this.standing.values()].some(({ visible }) => visible)) return;
    const [places, colours] = [this.cloth.getAttribute("position"), this.cloth.getAttribute("color")];
    for (let at = 0; at < places.count; at++) {
      const along = places.getX(at) / CLOTH.wide;
      const out = wavesAt(along, clock);
      places.setZ(at, out);
      // Folds, or it would be a sheet of paper
      const light = 0.88 + 0.75 * out;
      colours.setXYZ(at, light, light, light);
    }
    places.needsUpdate = true;
    colours.needsUpdate = true;
  }

  close(): void {
    for (const one of [this.pole, this.cloth, this.wood, this.white]) one.dispose();
  }
}
