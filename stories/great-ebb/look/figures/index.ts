import type { StoryLook } from "../../../../src/story/types.ts";
import { deepfolkFigures } from "./deepfolk.ts";
import { drownedFigures } from "./drowned.ts";
import { leagueFigures } from "./league.ts";
import { placeFigures } from "./places.ts";

export const figures = {
  ...leagueFigures,
  ...deepfolkFigures,
  ...drownedFigures,
  ...placeFigures,
} satisfies StoryLook["figures"];
