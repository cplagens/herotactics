import type { SkillDef } from "../../src/story/types.ts";

// Three paths with three steps each. First guesses: each step should be worth about one building of the first tier.
const league = [
  { id: "league.caulked", path: "war", shield: 3 },
  { id: "league.regulars", path: "war", teach: 30 },
  { id: "league.ironclad", path: "war", shield: 4 },
  { id: "league.deepbreath", path: "magic", power: 2 },
  { id: "league.grog", path: "magic", heal: 8 },
  { id: "league.ironlung", path: "magic", power: 2 },
  { id: "league.shortcuts", path: "world", march: 2 },
  { id: "league.partner", path: "world", income: { gold: 15 } },
  { id: "league.spyglass", path: "world", sight: 2 },
] as const;

const deepfolk = [
  { id: "deepfolk.scaleskin", path: "war", shield: 3 },
  { id: "deepfolk.shoalmind", path: "war", teach: 30 },
  { id: "deepfolk.carapace", path: "war", shield: 4 },
  { id: "deepfolk.undertone", path: "magic", power: 2 },
  { id: "deepfolk.saltcure", path: "magic", heal: 8 },
  { id: "deepfolk.whalesong", path: "magic", power: 2 },
  { id: "deepfolk.slipstream", path: "world", march: 2 },
  { id: "deepfolk.dowser", path: "world", income: { water: 3 } },
  { id: "deepfolk.lanterneye", path: "world", sight: 2 },
] as const;

export const skills: readonly SkillDef[] = [
  ...league.map((skill) => ({ ...skill, faction: "league" })),
  ...deepfolk.map((skill) => ({ ...skill, faction: "deepfolk" })),
];
