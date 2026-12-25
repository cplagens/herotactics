import type { TextTable } from "../../../src/story/types.ts";
import { FORMS } from "../factions/ranks.ts";

/** One name for each kind, with a star for every rank after the first. Talents do not show in it. */
export const unitNames = (names: TextTable): TextTable =>
  Object.fromEntries(
    Object.entries(names).flatMap(([id, name]) =>
      FORMS.map(({ end, rank }) => [
        `unit.${id}${end}`,
        rank === 1 ? name : `${name} ${"★".repeat(rank - 1)}`,
      ]),
    ),
  );
