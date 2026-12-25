// Pictures of figures for the menus: drawn once by the graphics card when they are needed, then kept as images.
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import type { ModelsLook } from "../story/model.ts";
import type { Colour } from "../story/types.ts";
import { Figure } from "./figure.ts";
import { Geometries } from "./geometries.ts";
import type { Kit } from "./kit.ts";

const SIZE = 144;

export type Painter = (unit: string, colour: Colour, whole: boolean) => HTMLCanvasElement | null;

/** `whole`: from head to foot, otherwise the face. */
export function painter(kit: Kit, look: ModelsLook): Painter {
  const pictures = new Map<string, HTMLCanvasElement>();
  const geometries = new Geometries(kit, look);
  let studio: ReturnType<typeof createStudio> | null = null;

  const paint = (unit: string, colour: Colour, whole: boolean): HTMLCanvasElement | null => {
    const model = `unit.${unit}`;
    const def = look.figures[model];
    if (!def) return null;
    studio ??= createStudio();
    const figure = new Figure(kit, geometries.of(model, colour), def);
    const idle = def.moves?.idle ?? look.moves.idle;
    const clip = idle && kit.clips.get(idle.clip);
    if (idle && clip) figure.pose(idle.clip, clip, 0, 0);
    figure.body.rotation.y = 0.45;
    const [, high] = def.size ?? [1, 1];
    const picture = studio(figure, high, whole);
    figure.close();
    return picture;
  };

  return (unit, colour, whole) => {
    const key = `${unit} ${colour} ${whole}`;
    const picture = pictures.get(key) ?? paint(unit, colour, whole);
    if (!picture) return null;
    pictures.set(key, picture);
    // The order shows a squad several times
    const copy = picture.cloneNode() as HTMLCanvasElement;
    copy.getContext("2d")?.drawImage(picture, 0, 0);
    return copy;
  };
}

function createStudio() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const sun = new DirectionalLight("#fff0d2", 3);
  sun.position.set(-3, 5, 5);
  const back = new DirectionalLight("#9fc4ff", 2);
  back.position.set(4, 3, -5);
  const scene = new Scene();
  scene.add(sun, back, new HemisphereLight("#cfe2ff", "#6b5a48", 1.4));
  const camera = new PerspectiveCamera(24, 1, 0.1, 50);
  return (figure: Figure, high: number, whole: boolean): HTMLCanvasElement => {
    // From further away if it would not fit
    const far = Math.max(1, high / 1.2);
    camera.position.set(0, (whole ? 1.5 : 1.75) * high, (whole ? 7.6 : 4.2) * far);
    camera.lookAt(0, (whole ? 1.12 : 1.62) * high, 0);
    scene.add(figure.body);
    renderer.render(scene, camera);
    scene.remove(figure.body);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.getContext("2d")?.drawImage(renderer.domElement, 0, 0);
    return canvas;
  };
}
