import type { BuildingDef } from "../../src/story/types.ts";

// A city has fewer slots than there are buildings: nobody gets everything. First guesses, about two days of income for
// a simple one. What is worth a pearl waits until somebody holds a pearl bank.

const league = [
  // More squads, or more of the good ones?
  {
    id: "league.markethall",
    branch: "economy",
    cost: { gold: 80, salvage: 6 },
    days: 2,
    income: { gold: 25 },
  },
  { id: "league.cistern", branch: "economy", cost: { gold: 60, salvage: 6 }, days: 2, income: { water: 3 } },
  {
    id: "league.breakers",
    branch: "economy",
    cost: { gold: 70, salvage: 4 },
    days: 2,
    income: { salvage: 2 },
  },
  {
    id: "league.quay",
    branch: "military",
    cost: { gold: 50, salvage: 5 },
    days: 1,
    recruits: ["league.dockhand", "league.harpooner"],
    // Dockhands and doctors alone never held a wall against shields (`npm run world`)
    militia: "league.pikeman",
  },
  {
    id: "league.powderhouse",
    branch: "military",
    cost: { gold: 60, salvage: 8 },
    days: 2,
    needs: "league.quay",
    recruits: ["league.gunner"],
    militia: "league.cannoneer",
  },
  // The League heals nowhere but at home, so it had better be quick there
  {
    id: "league.sickbay",
    branch: "military",
    cost: { gold: 60, salvage: 6 },
    days: 2,
    recruits: ["league.doctor"],
    militia: "league.whaler",
    heal: 33,
  },
  {
    id: "league.drillyard",
    branch: "military",
    cost: { gold: 120, salvage: 12, pearls: 1 },
    days: 3,
    needs: "league.quay",
    recruits: ["league.pikeman", "league.whaler"],
  },
  {
    id: "league.foundry",
    branch: "military",
    cost: { gold: 140, salvage: 16, pearls: 1 },
    days: 3,
    needs: "league.powderhouse",
    recruits: ["league.cannoneer", "league.barber"],
  },
  { id: "league.lighthouse", branch: "lore", cost: { gold: 50, salvage: 5 }, days: 2, sight: 3 },
  {
    id: "league.chartroom",
    branch: "lore",
    cost: { gold: 90, salvage: 6, pearls: 1 },
    days: 3,
    needs: "league.lighthouse",
    march: 2,
  },
  // Tier 3. Hold the line and shoot from behind it, or fetch them and board? One city cannot do both
  {
    id: "league.seawall",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "league.drillyard",
    recruits: ["league.wavebreaker", "league.hunter"],
  },
  {
    id: "league.boardingdock",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "league.drillyard",
    recruits: ["league.boarder", "league.chainthrower"],
  },
  // Slow and far, or close and steady?
  {
    id: "league.siegeworks",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "league.foundry",
    recruits: ["league.mortar", "league.surgeon"],
  },
  {
    id: "league.gundeck",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "league.foundry",
    recruits: ["league.broadside", "league.quartermaster"],
  },
] as const;

const deepfolk = [
  {
    id: "deepfolk.shellmarket",
    branch: "economy",
    cost: { gold: 80, salvage: 6 },
    days: 2,
    income: { gold: 25 },
  },
  {
    id: "deepfolk.deepwell",
    branch: "economy",
    cost: { gold: 60, salvage: 6 },
    days: 2,
    income: { water: 3 },
  },
  // The only pearls that nobody guards, but they grow slowly
  {
    id: "deepfolk.pearlgarden",
    branch: "economy",
    cost: { gold: 100, salvage: 8 },
    days: 4,
    income: { pearls: 1 },
  },
  {
    id: "deepfolk.guardreef",
    branch: "military",
    cost: { gold: 50, salvage: 5 },
    days: 1,
    recruits: ["deepfolk.tideguard", "deepfolk.eel"],
  },
  {
    id: "deepfolk.choir",
    branch: "military",
    cost: { gold: 60, salvage: 8 },
    days: 2,
    recruits: ["deepfolk.singer"],
  },
  {
    id: "deepfolk.nursery",
    branch: "military",
    cost: { gold: 60, salvage: 6 },
    days: 2,
    recruits: ["deepfolk.jellyfish"],
    heal: 33,
  },
  {
    id: "deepfolk.shellforge",
    branch: "military",
    cost: { gold: 120, salvage: 12, pearls: 1 },
    days: 3,
    needs: "deepfolk.guardreef",
    recruits: ["deepfolk.shellguard", "deepfolk.stormeel"],
  },
  {
    id: "deepfolk.tidehall",
    branch: "military",
    cost: { gold: 140, salvage: 16, pearls: 1 },
    days: 3,
    needs: "deepfolk.choir",
    recruits: ["deepfolk.tidecaller", "deepfolk.drifter"],
  },
  { id: "deepfolk.glowcoral", branch: "lore", cost: { gold: 50, salvage: 5 }, days: 2, sight: 3 },
  {
    id: "deepfolk.currents",
    branch: "lore",
    cost: { gold: 90, salvage: 6, pearls: 1 },
    days: 3,
    needs: "deepfolk.glowcoral",
    march: 2,
  },
  // Tier 3. Stand in the middle of them, or hunt those behind?
  {
    id: "deepfolk.coralbastion",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "deepfolk.shellforge",
    recruits: ["deepfolk.reefwall", "deepfolk.stormcoil"],
  },
  {
    id: "deepfolk.huntinggrounds",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "deepfolk.shellforge",
    recruits: ["deepfolk.breaker", "deepfolk.huntingeel"],
  },
  // Wear them down, or outlast them?
  {
    id: "deepfolk.vortex",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "deepfolk.tidehall",
    recruits: ["deepfolk.maelstrom", "deepfolk.bloom"],
  },
  {
    id: "deepfolk.stillwater",
    branch: "military",
    cost: { gold: 260, salvage: 24, pearls: 2 },
    days: 4,
    extends: "deepfolk.tidehall",
    recruits: ["deepfolk.lullaby", "deepfolk.veil"],
  },
] as const;

const saltorder = [
  // More monks, or more of what they wake?
  {
    id: "saltorder.saltworks",
    branch: "economy",
    cost: { gold: 80, salvage: 6 },
    days: 2,
    income: { gold: 25 },
  },
  {
    id: "saltorder.dewnets",
    branch: "economy",
    cost: { gold: 60, salvage: 6 },
    days: 2,
    income: { water: 3 },
  },
  {
    id: "saltorder.shardyard",
    branch: "economy",
    cost: { gold: 70, salvage: 4 },
    days: 2,
    income: { salvage: 2 },
  },
  {
    id: "saltorder.quarry",
    branch: "military",
    cost: { gold: 50, salvage: 5 },
    days: 1,
    recruits: ["saltorder.pillar", "saltorder.liner"],
    militia: "saltorder.monolith",
  },
  {
    id: "saltorder.dryinghouse",
    branch: "military",
    cost: { gold: 60, salvage: 8 },
    days: 2,
    needs: "saltorder.quarry",
    recruits: ["saltorder.slinger"],
    militia: "saltorder.brinecaster",
  },
  {
    id: "saltorder.belfry",
    branch: "military",
    cost: { gold: 60, salvage: 6 },
    days: 2,
    recruits: ["saltorder.ringer"],
    militia: "saltorder.warder",
    heal: 33,
  },
  {
    id: "saltorder.statuary",
    branch: "military",
    cost: { gold: 120, salvage: 12, pearls: 1 },
    days: 3,
    needs: "saltorder.quarry",
    recruits: ["saltorder.monolith", "saltorder.warder"],
  },
  {
    id: "saltorder.chapterhouse",
    branch: "military",
    cost: { gold: 140, salvage: 16, pearls: 1 },
    days: 3,
    needs: "saltorder.dryinghouse",
    recruits: ["saltorder.brinecaster", "saltorder.bellwarden"],
  },
  { id: "saltorder.pillarwatch", branch: "lore", cost: { gold: 50, salvage: 5 }, days: 2, sight: 3 },
  {
    id: "saltorder.pilgrimroad",
    branch: "lore",
    cost: { gold: 90, salvage: 6, pearls: 1 },
    days: 3,
    needs: "saltorder.pillarwatch",
    march: 2,
  },
] as const;

export const buildings: readonly BuildingDef[] = [
  ...league.map((building) => ({ ...building, faction: "league" })),
  ...deepfolk.map((building) => ({ ...building, faction: "deepfolk" })),
  ...saltorder.map((building) => ({ ...building, faction: "saltorder" })),
];
