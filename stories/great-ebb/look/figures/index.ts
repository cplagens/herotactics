import type { StoryLook } from "../../../../src/story/types.ts";
import { deepfolkFigures } from "./deepfolk.ts";
import { drownedFigures } from "./drowned.ts";
import { leagueFigures } from "./league.ts";
import { placeFigures } from "./places.ts";
import { saltorderFigures } from "./saltorder.ts";
import { veteranFigures } from "./veterans.ts";

export const figures = {
  ...leagueFigures,
  ...deepfolkFigures,
  ...drownedFigures,
  ...saltorderFigures,
  ...placeFigures,
  ...veteranFigures,
} satisfies StoryLook["figures"];
