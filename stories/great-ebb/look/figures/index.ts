import type { StoryLook } from "../../../../src/story/types.ts";
import { deepfolkFigures } from "./deepfolk.ts";
import { leagueFigures } from "./league.ts";
import { placeFigures } from "./places.ts";

export const figures = {
  ...leagueFigures,
  ...deepfolkFigures,
  ...placeFigures,
} satisfies StoryLook["figures"];
