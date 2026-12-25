// From where the battlefield is seen: slanted from above, turned, moved and zoomed by hand.
import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from "three";
import type { Point } from "../view/hexLayout.ts";
import { TURN_STEP } from "../view/hexLayout.ts";
import type { Insets, Size } from "../view/viewport.ts";

/** How steep the view is, in radians: 90° would be straight down. */
const PITCH = 0.88;
/** Narrow, so that figures at the back are not much smaller. */
const FIELD_OF_VIEW = 26;
const NEAREST = 11;
/** For the blow that decides a battle. */
const CLOSE = 15;
/** Held upright, a phone shows a field that is wider than deep much larger from its narrow side: own squads in front. */
const UPRIGHT = -Math.PI / 2;
/** The card with the texts then goes from edge to edge and would lie on the own squads. Part of the height. */
const CARD = 0.23;
/** After so many milliseconds about a third of the way is left. */
const TURN_PACE = 90;
const LOOK_PACE = 160;

export class Eye {
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 400);
  /** As in hexLayout.ts: clockwise on the screen. */
  angle = 0;
  private goal = 0;
  private readonly target = new Vector3();
  private wish: Vector3 | null = null;
  private wishedDistance: number | null = null;
  /** Somebody has chosen a part of the field: then turning leaves it at that. */
  private chosen = false;
  /** Somebody has turned the field: then the angle stays when the window changes. */
  private turned = false;
  private distance = 40;
  private furthest = 80;
  private size: Size = { width: 1, height: 1 };
  private corners: readonly Vector3[] = [];
  private near: { readonly place: Vector3; readonly part: number } | null = null;
  private readonly insets: Insets;

  constructor(insets: Insets) {
    this.insets = insets;
  }

  /** The whole field between the buttons. `corners`: the outermost places of it. */
  fit(corners: readonly Vector3[]): void {
    this.corners = corners;
    this.chosen = false;
    this.wish = null;
    this.wishedDistance = null;
    if (!this.turned) this.goal = this.size.height > this.size.width ? UPRIGHT : 0;
    // Far enough to see all of it from every side
    this.furthest = 0;
    for (const side of [TURN_STEP, Math.PI / 2, 2 * TURN_STEP, 0]) {
      this.angle = this.goal + side;
      this.frame();
    }
    this.place();
  }

  /** Moves target and distance so that the whole field is seen from the angle of now. */
  private frame(): void {
    const { corners } = this;
    const middle = corners.reduce((sum, corner) => sum.add(corner), new Vector3());
    this.target.copy(middle.divideScalar(Math.max(1, corners.length)));
    const { width, height } = this.size;
    const { top } = this.insets;
    const bottom = height > width ? Math.max(this.insets.bottom, height * CARD) : this.insets.bottom;
    // Twice: how high the field lies on the screen depends on the distance
    for (let round = 0; round < 4; round++) {
      let [near, far] = [NEAREST, 200];
      for (let step = 0; step < 18; step++) {
        this.distance = (near + far) / 2;
        const { left, right, upper, lower } = this.seen();
        if (right - left <= width - 16 && lower - upper <= height - top - bottom) far = this.distance;
        else near = this.distance;
      }
      this.distance = far;
      const { left, right, upper, lower } = this.seen();
      this.shift(width / 2 - (left + right) / 2, (top + height - bottom) / 2 - (upper + lower) / 2);
    }
    this.furthest = Math.max(this.furthest, this.distance * 1.15);
  }

  private seen() {
    this.place();
    const points = this.corners.map((corner) => this.screenOf(corner));
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    return { left: Math.min(...xs), right: Math.max(...xs), upper: Math.min(...ys), lower: Math.max(...ys) };
  }

  resize(size: Size): void {
    this.size = size;
    this.camera.aspect = size.width / size.height;
    this.camera.updateProjectionMatrix();
  }

  /** Follows the hand: the place under `at` stays there. Without it the whole field stays in sight. */
  spin(by: number, at: Point | null): void {
    this.turned = true;
    this.wish = null;
    this.wishedDistance = null;
    const before = at && this.groundAt(at, this.target.y);
    this.angle += by;
    this.goal = this.angle;
    if (at) this.chosen = true;
    if (!this.chosen) this.frame();
    this.place();
    const after = at && this.groundAt(at, this.target.y);
    if (before && after) {
      this.target.add(before.sub(after));
      this.stay();
      this.place();
    }
  }

  turn(steps: number): void {
    this.turned = true;
    this.goal += steps * TURN_STEP;
    if (this.chosen) return;
    // From another side the field is wider or deeper: look ahead how it fits, then go there while turning
    const now = { angle: this.angle, distance: this.distance, target: this.target.clone() };
    this.angle = this.goal;
    this.frame();
    this.wish = this.target.clone();
    this.wishedDistance = this.distance;
    this.target.copy(now.target);
    this.angle = now.angle;
    this.distance = now.distance;
    this.place();
  }

  /** Returns whether the view has moved. */
  update(passed: number, still: boolean): boolean {
    const left = this.goal - this.angle;
    if (left === 0 && !this.wish && this.wishedDistance === null) return false;
    const arrives = still || Math.abs(left) < 0.004;
    this.angle = arrives ? this.goal : this.angle + left * (1 - Math.exp(-passed / TURN_PACE));
    if (this.wish) {
      this.target.lerp(this.wish, still ? 1 : 1 - Math.exp(-passed / LOOK_PACE));
      if (this.target.distanceTo(this.wish) < 0.02) this.wish = null;
    }
    if (this.wishedDistance !== null) {
      const rest = this.wishedDistance - this.distance;
      this.distance += rest * (still ? 1 : 1 - Math.exp(-passed / LOOK_PACE));
      if (Math.abs(rest) < 0.02) this.wishedDistance = null;
    }
    this.place();
    return true;
  }

  /** The ground follows the finger. */
  pan(dx: number, dy: number): void {
    this.byHand();
    this.shift(dx, dy);
  }

  private byHand(): void {
    this.chosen = true;
    this.wish = null;
    this.wishedDistance = null;
  }

  private shift(dx: number, dy: number): void {
    const { width, height } = this.size;
    const from = this.groundAt({ x: width / 2, y: height / 2 }, this.target.y);
    const to = this.groundAt({ x: width / 2 + dx, y: height / 2 + dy }, this.target.y);
    if (from && to) this.target.add(from.sub(to));
    this.stay();
    this.place();
  }

  /** What lies under the point stays there. */
  zoom(point: Point, factor: number): void {
    this.byHand();
    const before = this.groundAt(point, this.target.y);
    this.distance = Math.min(this.furthest, Math.max(NEAREST, this.distance / factor));
    this.place();
    const after = this.groundAt(point, this.target.y);
    if (before && after) this.target.add(before.sub(after));
    this.stay();
    this.place();
  }

  /** Goes there, unless it is well in sight. */
  lookAt(place: Vector3, part: number): void {
    const { width, height } = this.size;
    const { x, y } = this.screenOf(place);
    const [right, down] = [x - width / 2, y - height / 2];
    if (Math.abs(right) < width * part && Math.abs(down) < height * part) return;
    this.wish = place.clone().setY(this.target.y);
    if (this.chosen) return;
    // The whole field is in sight: only away from the edge, or the view would run to and fro with every turn
    const within = (off: number, most: number) => Math.min(most, Math.max(-most, off));
    const goal = {
      x: width / 2 + within(right, width * part),
      y: height / 2 + within(down, height * part),
    };
    const [from, to] = [this.groundAt({ x, y }, this.target.y), this.groundAt(goal, this.target.y)];
    if (from && to) this.wish = this.target.clone().add(from.sub(to));
  }

  /** Where a place is seen, in CSS pixels. */
  screenOf(place: Vector3): Point {
    const { x, y } = SPOT.copy(place).project(this.camera);
    return { x: ((x + 1) / 2) * this.size.width, y: ((1 - y) / 2) * this.size.height };
  }

  /** How high something is on the screen that stands upright in the middle of the view. CSS pixels. */
  heightOf(high: number): number {
    const foot = this.screenOf(this.target);
    return Math.abs(foot.y - this.screenOf(AIM.copy(this.target).setY(this.target.y + high)).y);
  }

  /** The place at this height under a point of the screen. */
  groundAt({ x, y }: Point, height: number): Vector3 | null {
    const { width, height: high } = this.size;
    RAY.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / high) * 2), this.camera);
    return RAY.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -height), new Vector3());
  }

  /** The middle of the view never leaves the field. */
  private stay(): void {
    const [xs, zs] = [this.corners.map(({ x }) => x), this.corners.map(({ z }) => z)];
    if (xs.length === 0) return;
    this.target.x = Math.min(Math.max(...xs), Math.max(Math.min(...xs), this.target.x));
    this.target.z = Math.min(Math.max(...zs) + 4, Math.max(Math.min(...zs) - 4, this.target.z));
  }

  /** Goes nearer to a place for as long as it is asked for. `part`: 0 = as before, 1 = all the way. */
  approach(place: Vector3 | null, part: number): void {
    this.near = place && part > 0 ? { place, part } : null;
  }

  /** `shake`: how far it trembles. */
  place(shake = 0): void {
    const { near } = this;
    const target = near ? AIM.copy(this.target).lerp(near.place, near.part) : this.target;
    const close = Math.min(this.distance, CLOSE);
    const distance = near ? this.distance + (close - this.distance) * near.part : this.distance;
    const flat = Math.cos(PITCH) * distance;
    this.camera.position.set(
      target.x + Math.sin(this.angle) * flat + shake,
      target.y + Math.sin(PITCH) * distance - shake,
      target.z + Math.cos(this.angle) * flat,
    );
    this.camera.lookAt(target.x + shake, target.y, target.z);
    this.camera.updateMatrixWorld();
  }
}
const SPOT = new Vector3();
const AIM = new Vector3();
const RAY = new Raycaster();
