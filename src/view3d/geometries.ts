import type { BufferGeometry } from "three";
import type { ModelsLook } from "../story/model.ts";
import type { Colour } from "../story/types.ts";
import { figureGeometry } from "./figure.ts";
import type { Kit } from "./kit.ts";

/** One geometry for each kind of figure and faction, however many of them stand there. */
export class Geometries {
  private readonly known = new Map<string, BufferGeometry>();
  private readonly kit: Kit;
  private readonly look: ModelsLook;

  constructor(kit: Kit, look: ModelsLook) {
    this.kit = kit;
    this.look = look;
  }

  of(model: string, colour: Colour): BufferGeometry {
    const key = `${model} ${colour}`;
    const def = this.look.figures[model];
    if (!def) throw new Error(`There is no model for "${model}"`);
    const geometry = this.known.get(key) ?? figureGeometry(this.kit, def, colour, this.look.metals);
    this.known.set(key, geometry);
    return geometry;
  }

  close(): void {
    for (const geometry of this.known.values()) geometry.dispose();
  }
}
