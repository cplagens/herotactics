import type { ResourceDef } from "../../src/story/types.ts";

export const resources = [
  { id: "gold", role: "money" },
  { id: "salvage", role: "build" },
  { id: "water", role: "upkeep" },
  { id: "pearls", role: "rare" },
] satisfies ResourceDef[];
