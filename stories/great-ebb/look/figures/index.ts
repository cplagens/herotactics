import type { StoryLook } from "../../../../src/story/types.ts";
import { deepfolkFigures } from "./deepfolk.ts";
import { leagueFigures } from "./league.ts";

export const figures = { ...leagueFigures, ...deepfolkFigures } satisfies StoryLook["figures"];
