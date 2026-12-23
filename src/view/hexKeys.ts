// Which hex an arrow key leads to. Hexes have no neighbour straight above or below: up and down go to and fro between
// the two that come closest, so that somebody who keeps pressing stays in the same column of the screen.
import { type Hex, hexKey, neighbours } from "../core/hex.ts";
import type { FieldMap } from "../core/map.ts";
import { hexCentre } from "./hexLayout.ts";

export type Arrow = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
const ARROWS: ReadonlySet<string> = new Set<Arrow>(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
export const isArrow = (key: string): key is Arrow => ARROWS.has(key);

/** `column`: where on the screen the way up or down has begun. Null: the map ends here. */
export function hexTowards(
  fields: FieldMap,
  from: Hex,
  arrow: Arrow,
  angle: number,
  column: number,
): Hex | null {
  // Heights do not count: a hill is not further up
  const start = hexCentre(from, 0, angle);
  const upright = arrow === "ArrowUp" || arrow === "ArrowDown";
  const sign = arrow === "ArrowUp" || arrow === "ArrowLeft" ? -1 : 1;
  const found = neighbours(from)
    .filter((hex) => fields.has(hexKey(hex)))
    .map((hex) => ({ hex, at: hexCentre(hex, 0, angle) }))
    // Beside each other at the same height on the screen, up to rounding
    .filter(({ at }) => {
      const [dx, dy] = [at.x - start.x, at.y - start.y];
      return upright ? dy * sign > 1 : Math.abs(dy) < 1 && dx * sign > 1;
    })
    .sort((a, b) => Math.round(Math.abs(a.at.x - column) - Math.abs(b.at.x - column)) || b.at.x - a.at.x);
  return found[0]?.hex ?? null;
}
