// Glow over the finished picture: what is very bright shines beyond its edges. Works on a copy of what is on the screen,
// so that smooth edges, colours of factions and marks stay exactly as they are. Only light is added.
import {
  AdditiveBlending,
  FramebufferTexture,
  LinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/** Each pixel of the copies stands for so many of the screen. */
const NEAR = 4;
const FAR = 12;

const VERTEX = `
varying vec2 at;
void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const head = `
varying vec2 at;
uniform sampler2D from;
uniform vec2 step;`;
// Only the brightest, and coloured light sooner than white: sunny sand is no lamp
const PICK = `${head}
void main() {
  vec3 sum = vec3(0.0);
  for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++)
    sum += texture2D(from, at + (vec2(x, y) - 0.5) * 2.0 * step).rgb;
  vec3 colour = sum / 4.0;
  float top = max(colour.r, max(colour.g, colour.b));
  float low = min(colour.r, min(colour.g, colour.b));
  float bright = smoothstep(0.93, 1.0, top) * (0.35 + 0.65 * smoothstep(0.1, 0.6, top - low));
  gl_FragColor = vec4(colour * bright, 1.0);
}`;
const BLUR = `${head}
void main() {
  vec3 sum = texture2D(from, at).rgb * 0.227;
  sum += (texture2D(from, at + step * 1.385).rgb + texture2D(from, at - step * 1.385).rgb) * 0.316;
  sum += (texture2D(from, at + step * 3.231).rgb + texture2D(from, at - step * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(sum, 1.0);
}`;
const ADD = `${head}
uniform sampler2D wide;
void main() { gl_FragColor = vec4(texture2D(from, at).rgb * 0.45 + texture2D(wide, at).rgb * 0.75, 1.0); }`;

export class Glow {
  private readonly renderer: WebGLRenderer;
  private readonly size = new Vector2();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new Mesh(new PlaneGeometry(2, 2));
  private readonly scene = new Scene();
  private readonly pick = passOf(PICK);
  private readonly blur = passOf(BLUR);
  private readonly add = passOf(ADD, true);
  private picture: FramebufferTexture | null = null;
  private targets: WebGLRenderTarget[] = [];

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Right after the picture has been drawn. */
  render(): void {
    const { renderer } = this;
    const now = renderer.getDrawingBufferSize(SIZE);
    if (!this.picture || !now.equals(this.size)) this.measure(now);
    const [near, nearToo, far, farToo] = this.targets;
    if (!this.picture || !near || !nearToo || !far || !farToo) return;
    renderer.copyFramebufferToTexture(this.picture);
    const { autoClear } = renderer;
    renderer.autoClear = false;
    this.pass(this.pick, this.picture, near, 1 / now.x, 1 / now.y);
    this.soften(near, nearToo);
    this.pass(this.blur, near.texture, far, 0, 0);
    this.soften(far, farToo);
    this.soften(far, farToo);
    if (this.add.uniforms.wide) this.add.uniforms.wide.value = far.texture;
    this.pass(this.add, near.texture, null, 0, 0);
    renderer.autoClear = autoClear;
  }

  private soften(target: WebGLRenderTarget, spare: WebGLRenderTarget): void {
    this.pass(this.blur, target.texture, spare, 1 / target.width, 0);
    this.pass(this.blur, spare.texture, target, 0, 1 / target.height);
  }

  private pass(
    material: ShaderMaterial,
    from: Texture,
    to: WebGLRenderTarget | null,
    x: number,
    y: number,
  ): void {
    const { uniforms } = material;
    if (uniforms.from) uniforms.from.value = from;
    if (uniforms.step) uniforms.step.value.set(x, y);
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  private measure({ x, y }: Vector2): void {
    this.clear();
    this.size.set(x, y);
    this.picture = new FramebufferTexture(x, y);
    this.picture.minFilter = LinearFilter;
    this.picture.magFilter = LinearFilter;
    this.targets = [NEAR, NEAR, FAR, FAR].map(
      (part) => new WebGLRenderTarget(Math.ceil(x / part), Math.ceil(y / part), { depthBuffer: false }),
    );
  }

  private clear(): void {
    this.picture?.dispose();
    for (const target of this.targets) target.dispose();
    this.picture = null;
    this.targets = [];
  }

  close(): void {
    this.clear();
    this.quad.geometry.dispose();
    for (const material of [this.pick, this.blur, this.add]) material.dispose();
  }
}
const SIZE = new Vector2();

function passOf(fragmentShader: string, adds = false): ShaderMaterial {
  return new ShaderMaterial({
    ...{ vertexShader: VERTEX, fragmentShader, toneMapped: false },
    uniforms: { from: { value: null }, wide: { value: null }, step: { value: new Vector2() } },
    ...{ depthTest: false, depthWrite: false, transparent: adds },
    blending: adds ? AdditiveBlending : NoBlending,
  });
}
