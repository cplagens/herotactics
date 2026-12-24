import type { TextTable } from "../../../src/story/types.ts";
import { RANKS, rankId } from "../factions/ranks.ts";

/** One name for each kind, with a star for every rank after the first. */
export const unitNames = (names: TextTable): TextTable =>
  Object.fromEntries(
    Object.entries(names).flatMap(([id, name]) =>
      RANKS.map((rank) => [
        `unit.${rankId(id, rank)}`,
        rank === 1 ? name : `${name} ${"★".repeat(rank - 1)}`,
      ]),
    ),
  );
