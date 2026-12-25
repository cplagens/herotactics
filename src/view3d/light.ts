// Where the light of the battlefield comes from: the sun, a sky around everything, soft dark spots where something stands
// on the ground, and haze over what is far away.
import {
  BackSide,
  type Camera,
  CanvasTexture,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import type { Colour } from "../story/types.ts";
import type { Quality } from "./quality.ts";

const [AHEAD, AWAY] = [new Vector3(), new Vector3()];
const SUN = { colour: "#fff0d2", from: new Vector3(-14, 26, 12) };
/** From behind, so that figures stand out from the ground. */
const RIM = { colour: "#9fc4ff", from: new Vector3(10, 9, -18) };
const SKY = { above: "#bcd6ff", side: "#f3dfc4", below: "#6b5a48" };
/** Of the way to the background behind the field. */
const HAZE = "#8fb4ff";
/** Of the sky: more of it, and the shadows of the sun fade. */
const AROUND = 0.6;

export class Light {
  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly sun = new DirectionalLight(SUN.colour);
  /** Instead of the surroundings, where they cost too much. */
  private readonly plain = new HemisphereLight("#cfe2ff", "#6b5a48", 1.25);
  private readonly haze: Fog;
  private readonly around: WebGLRenderTarget;
  private readonly corners: readonly Vector3[];

  /** `corners`: the outermost places of the field. */
  constructor(renderer: WebGLRenderer, scene: Scene, corners: readonly Vector3[], background: Colour) {
    this.renderer = renderer;
    this.scene = scene;
    this.corners = corners;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    const middle = corners
      .reduce((sum, corner) => sum.add(corner), new Vector3())
      .divideScalar(Math.max(1, corners.length));
    this.haze = new Fog(new Color(background).lerp(new Color(HAZE), 0.45));
    scene.background = backdropOf(background);
    this.around = surroundings(renderer);

    const { sun } = this;
    sun.position.copy(middle).add(SUN.from);
    sun.target.position.copy(middle);
    sun.castShadow = true;
    const reach = (Math.max(...corners.map((corner) => corner.length())) + 4) / 1.6;
    const box = { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 80 };
    Object.assign(sun.shadow.camera, box);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    const rim = new DirectionalLight(RIM.colour, 1.1);
    rim.position.copy(middle).add(RIM.from);
    rim.target.position.copy(middle);
    scene.add(sun, sun.target, rim, rim.target, this.plain);
  }

  set({ ratio, shadows, extras }: Quality): void {
    this.renderer.setPixelRatio(Math.min(ratio, Math.max(1, window.devicePixelRatio)));
    const { shadow } = this.sun;
    if (shadow.mapSize.x !== shadows) {
      shadow.mapSize.set(shadows, shadows);
      // three.js makes one of the new size with the next picture
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.scene.environment = extras ? this.around.texture : null;
    this.scene.environmentIntensity = AROUND;
    this.scene.fog = extras ? this.haze : null;
    this.plain.visible = !extras;
    // The sky is softer than the flat light: the sun makes up for it
    this.sun.intensity = extras ? 3.5 : 3.1;
    CONTACT.visible = extras;
  }

  /**
   * The haze begins in the middle of the field and stays thin at its far edge (about a sixth), however far away and from
   * whatever side it is seen: whoever stands there must be as clear as the others.
   */
  follow(camera: Camera): void {
    camera.getWorldDirection(AHEAD);
    const depths = this.corners.map((corner) => AWAY.copy(corner).sub(camera.position).dot(AHEAD));
    const [nearest, furthest] = [Math.min(...depths), Math.max(...depths)];
    this.haze.near = (nearest + furthest) / 2;
    this.haze.far = this.haze.near + 4 * Math.max(1, furthest - this.haze.near);
  }

  close(): void {
    this.around.dispose();
    this.sun.shadow.map?.dispose();
  }
}

/** Light from all sides, computed once: bright above, warm at the horizon, dim from the ground. */
function surroundings(renderer: WebGLRenderer): WebGLRenderTarget {
  const [above, side, below] = [new Color(SKY.above), new Color(SKY.side), new Color(SKY.below)];
  const sunny = new Color(SUN.colour);
  const towards = SUN.from.clone().normalize();
  const dome = new SphereGeometry(10, 48, 32);
  const places = dome.getAttribute("position");
  const colours: number[] = [];
  for (let index = 0; index < places.count; index++) {
    const way = new Vector3().fromBufferAttribute(places, index).normalize();
    const colour =
      way.y > 0
        ? side.clone().multiplyScalar(0.42).lerp(above.clone().multiplyScalar(0.62), Math.sqrt(way.y))
        : side
            .clone()
            .multiplyScalar(0.42)
            .lerp(below.clone().multiplyScalar(0.4), Math.min(1, -4 * way.y));
    // Around the sun the sky is brighter: that gives edges and helmets a shine
    colour.add(sunny.clone().multiplyScalar(1.6 * Math.max(0, way.dot(towards)) ** 16));
    colours.push(colour.r, colour.g, colour.b);
  }
  dome.setAttribute("color", new Float32BufferAttribute(colours, 3));
  const material = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  const sky = new Scene();
  sky.add(new Mesh(dome, material));
  const maker = new PMREMGenerator(renderer);
  const target = maker.fromScene(sky, 0.03);
  maker.dispose();
  dome.dispose();
  material.dispose();
  return target;
}

const CONTACT = new MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  fog: false,
  toneMapped: false,
});
const SPOT = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** The soft dark spot under something that stands on the ground: `wide` and `deep` from its middle to its edge. */
export function contactOf(wide: number, deep: number): Mesh {
  CONTACT.map ??= paintedOf(128, (brush) => {
    const spot = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, alpha] of [
      [0, 0.62],
      [0.45, 0.5],
      [0.75, 0.18],
      [1, 0],
    ] as const)
      spot.addColorStop(at, `rgb(8 10 20 / ${alpha})`);
    return spot;
  });
  const mesh = new Mesh(SPOT, CONTACT);
  mesh.scale.set(wide, 1, deep);
  mesh.position.y = 0.02;
  // On the coloured disc of a figure, not under it
  mesh.renderOrder = 1;
  return mesh;
}

/** Lighter in the middle, so that the field seems to float in front of something. */
function backdropOf(colour: Colour): CanvasTexture {
  const light = `#${new Color(colour).lerp(new Color(HAZE), 0.28).getHexString()}`;
  const dark = `#${new Color(colour).multiplyScalar(0.55).getHexString()}`;
  return paintedOf(256, (brush) => {
    const glow = brush.createRadialGradient(128, 90, 10, 128, 110, 190);
    glow.addColorStop(0, light);
    glow.addColorStop(0.55, colour);
    glow.addColorStop(1, dark);
    return glow;
  });
}

function paintedOf(size: number, paint: (brush: CanvasRenderingContext2D) => CanvasGradient): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const brush = canvas.getContext("2d");
  if (brush) {
    brush.fillStyle = paint(brush);
    brush.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
