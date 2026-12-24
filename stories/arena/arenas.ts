// The boards. Nearly all of the ground is the same; what stands on it makes the difference. Drawn as text: every second
// row is half a hex further to the right.
//   . ground   ~ slow ground   X chasm   B barrel   W wall   C crate   P pillar
import type { LadderDef, MapDef } from "../../src/story/types.ts";
import { armies } from "./factions/units.ts";

const THINGS: Record<string, string> = { B: "barrel", W: "wall", C: "crates", P: "pillar" };

function arena(id: string, ground: string, slow: string, rows: readonly string[]): MapDef {
  return {
    id,
    legend: { g: ground, s: slow, x: "abyss" },
    rows: rows.map((row) =>
      [...row.replaceAll(" ", "")].map((sign) => ({ "~": "s0", X: "x0" })[sign] ?? "g0").join(" "),
    ),
    obstacles: rows.flatMap((line, row) =>
      [...line.replaceAll(" ", "")].flatMap((sign, column) => {
        const obstacle = THINGS[sign];
        return obstacle ? [{ obstacle, column, row }] : [];
      }),
    ),
  };
}

export const maps = [
  // One against one: a barrel within reach of both
  arena("yard", "grass", "mud", [
    ". . . . . . . . .",
    " . . . . C . . . .",
    ". . . . . . . . .",
    " . . . B . B . . .",
    ". . . . . . . . .",
    " . . . . C . . . .",
  ]),
  // A chasm at both edges: whoever stands beside it can be pushed in
  arena("brink", "flagstone", "rubble", [
    ". . . . X X X . . . .",
    " . . . . X X . . . . .",
    ". . . . . . . . . . .",
    " . . . B . . . B . . .",
    ". . . . . . . . . . .",
    " . . . . X X . . . . .",
    ". . . . X X X . . . .",
  ]),
  // Walls against shooters, with barrels beside them
  arena("ramparts", "grass", "mud", [
    ". . . . . . . . . . . . .",
    " . . . W . . P . . W . . .",
    ". . . . W . . . . W . . .",
    " . . . . . B . B . . . . .",
    ". . . . . . . . . . . . .",
    " . . . W . . P . . W . . .",
    ". . . . W . . . . W . . .",
    " . . . . . . . . . . . . .",
  ]),
  // Two bridges over a chasm
  arena("bridges", "flagstone", "rubble", [
    ". . . . . . . . . . . . . .",
    " . . . . . . X X . . . . . .",
    ". . . B . . X X . . B . . .",
    " . . . . . . . . . . . . . .",
    ". . . . . X X X X . . . . .",
    " . . . . . . . . . . . . . .",
    ". . . B . . X X . . B . . .",
    " . . . . . . X X . . . . . .",
    ". . . . . . . . . . . . . .",
  ]),
  // A powder store: one barrel sets off the next
  arena("powder", "ash", "cinders", [
    ". . . . . . . . . . . . . . .",
    " . . . C . . . B . . . C . . .",
    ". . . . . . . B . . . . . . .",
    " . . . . B . C . C . B . . . .",
    ". . . . . . . B . . . . . . .",
    " . . . . B . C . C . B . . . .",
    ". . . . . . . B . . . . . . .",
    " . . . C . . . B . . . C . . .",
    ". . . . . . . . . . . . . . .",
  ]),
  // Pillars and slow ground: long ways for fighters
  arena("columns", "sand", "dunes", [
    ". . . . . . . . . . . . . . . .",
    " . . . . P . . ~ ~ . . P . . . .",
    ". . . . . . P . ~ . P . . . . .",
    " . . . W . . . . . . . . W . . .",
    ". . . . . B . P . P . B . . . .",
    " . . . W . . . . . . . . W . . .",
    ". . . . . . P . ~ . P . . . . .",
    " . . . . P . . ~ ~ . . P . . . .",
    ". . . . . . . . . . . . . . . .",
  ]),
  // Everything at once
  arena("coliseum", "sand", "dunes", [
    ". . . . . . . . . . . . . . . . .",
    " . . . . W . . X X . . W . . . . .",
    ". . . . . W . . X . . W . . . . .",
    " . . . . . . B . . . B . . . . . .",
    ". . . . P . . . X . . . P . . . .",
    " . . . . . B . X X . B . . . . . .",
    ". . . . P . . . X . . . P . . . .",
    " . . . . . . B . . . B . . . . . .",
    ". . . . . W . . X . . W . . . . .",
    " . . . . W . . X X . . W . . . . .",
    ". . . . . . . . . . . . . . . . .",
  ]),
] satisfies MapDef[];

const [FIGHTER, SHOOTER, GUARD, CASTER, CHAMPION] = [0, 1, 2, 3, 4];
const foes = (rank: number, ...roles: readonly number[]) => roles.map((role) => ({ role, rank }));

export const ladder = {
  id: "tournament",
  experience: { victory: 45, defeat: 20 },
  armies,
  steps: [
    { map: "yard", joins: [FIGHTER], foes: foes(1, FIGHTER) },
    { map: "brink", joins: [SHOOTER, GUARD], foes: foes(1, FIGHTER, SHOOTER) },
    { map: "ramparts", joins: [SHOOTER, GUARD], foes: foes(1, FIGHTER, SHOOTER, GUARD) },
    { map: "brink", joins: [FIGHTER, CASTER], foes: foes(1, FIGHTER, FIGHTER, GUARD, CASTER) },
    {
      map: "bridges",
      joins: [FIGHTER, SHOOTER, CASTER],
      foes: foes(1, FIGHTER, FIGHTER, SHOOTER, GUARD, CASTER),
    },
    {
      map: "powder",
      joins: [GUARD, CHAMPION],
      foes: [...foes(2, FIGHTER, SHOOTER), ...foes(1, FIGHTER, GUARD, SHOOTER, CASTER)],
    },
    {
      map: "ramparts",
      joins: [SHOOTER, CASTER, CHAMPION],
      foes: [...foes(2, FIGHTER, SHOOTER, GUARD), ...foes(1, FIGHTER, SHOOTER, CASTER, CHAMPION)],
    },
    {
      map: "columns",
      joins: [FIGHTER, GUARD, CHAMPION],
      foes: [...foes(2, FIGHTER, FIGHTER, SHOOTER, GUARD, CASTER), ...foes(1, SHOOTER, GUARD, CHAMPION)],
    },
    {
      map: "bridges",
      joins: [SHOOTER, CASTER, CHAMPION],
      foes: [
        ...foes(2, FIGHTER, FIGHTER, SHOOTER, SHOOTER, GUARD, CASTER),
        ...foes(1, GUARD, CHAMPION, CASTER),
      ],
    },
    {
      map: "powder",
      joins: [FIGHTER, GUARD, CHAMPION],
      foes: foes(2, FIGHTER, FIGHTER, FIGHTER, SHOOTER, SHOOTER, GUARD, GUARD, CASTER, CASTER, CHAMPION),
    },
    {
      map: "columns",
      joins: [SHOOTER, CASTER, CHAMPION],
      foes: [
        ...foes(3, FIGHTER, GUARD),
        ...foes(2, FIGHTER, FIGHTER, SHOOTER, SHOOTER, GUARD, CASTER, CHAMPION),
        ...foes(1, CASTER, CHAMPION),
      ],
    },
    {
      map: "coliseum",
      joins: [FIGHTER, SHOOTER, GUARD, CASTER, CHAMPION],
      foes: [
        ...foes(3, FIGHTER, SHOOTER, CHAMPION),
        ...foes(2, FIGHTER, FIGHTER, SHOOTER, GUARD, GUARD, CASTER, CHAMPION),
        ...foes(1, SHOOTER, CASTER),
      ],
    },
  ],
} satisfies LadderDef;
