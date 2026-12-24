// The map of a story as fields by hex. Rules and display read it, nobody changes it: what changes during a game
// belongs into the game state.
import type { MapDef } from "../story/types.ts";
import { fromOffset, type Hex, type HexKey, hexKey } from "./hex.ts";

/** `terrain` is an id from the story, `height` 0–3. */
export type Field = { readonly hex: Hex; readonly terrain: string; readonly height: number };
export type FieldMap = ReadonlyMap<HexKey, Field>;

/** The order of the fields is that of the rows. Errors mean a broken pack: the build checks them earlier. */
export function readMap(map: MapDef): FieldMap {
  const fields = new Map<HexKey, Field>();
  map.rows.forEach((tokens, row) => {
    tokens.split(" ").forEach((token, column) => {
      const terrain = map.legend[token.charAt(0)];
      const height = Number(token.slice(1));
      if (terrain === undefined || token.length !== 2 || !Number.isInteger(height)) {
        throw new Error(`Map ${map.id}, row ${row}: cannot read "${token}"`);
      }
      const hex = fromOffset(column, row);
      fields.set(hexKey(hex), { hex, terrain, height });
    });
  });
  return fields;
}

/** What stands on the map, by hex. */
export function readObstacles({
  obstacles = [],
}: Pick<MapDef, "obstacles">): Readonly<Record<HexKey, string>> {
  return Object.fromEntries(
    obstacles.map(({ obstacle, column, row }) => [hexKey(fromOffset(column, row)), obstacle]),
  );
}
