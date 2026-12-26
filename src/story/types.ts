// What a story pack contains (ARCHITECTURE §7.1). Data only: a pack becomes JSON, so no functions, no undefined.
// Grows with the rules: victory conditions get their types together with the code using them.
import type { FigureDef } from "./figure.ts";
import type { ModelsLook } from "./model.ts";
import type { MusicLook, SoundsLook } from "./sound.ts";

// Raise it when old packs no longer load. The loader accepts exactly this number.
export type EngineVersion = 1;

export type StoryPack = {
  readonly id: string;
  readonly version: string;
  readonly engine: EngineVersion;
  readonly resources: readonly ResourceDef[];
  readonly terrain: readonly TerrainDef[];
  // What can stand on the board of a battle besides squads. Missing = nothing
  readonly obstacles?: readonly ObstacleDef[];
  readonly factions: readonly FactionDef[];
  readonly units: readonly UnitDef[];
  readonly spells: readonly SpellDef[];
  readonly heroes: readonly HeroDef[];
  readonly skills: readonly SkillDef[];
  readonly maps: readonly MapDef[];
  // Boards that are drawn anew for each battle of a ladder. Missing = none
  readonly boards?: readonly BoardDef[];
  readonly battles: readonly BattleDef[];
  // Series of battles with an army that grows. Missing = none
  // What squads of a ladder can carry
  readonly items?: readonly ItemDef[];
  // What an army can get between two waves of an onslaught. Missing = nothing
  readonly boons?: readonly BoonDef[];
  readonly ladders?: readonly LadderDef[];
  readonly outposts: readonly OutpostDef[];
  readonly buildings: readonly BuildingDef[];
  readonly finds: readonly FindDef[];
  readonly worlds: readonly WorldDef[];
  readonly recipes: readonly WorldRecipeDef[];
  // World rules that this story switches on (ARCHITECTURE §7.2), applied in this order. Each at most once
  readonly modules: readonly ModuleDef[];
  readonly texts: StoryTexts;
  readonly look: StoryLook;
};

// GAME_DESIGN §4.4: each resource has exactly one role, `money` is required
export type ResourceRole = "money" | "build" | "upkeep" | "rare";
export type ResourceDef = { readonly id: string; readonly role: ResourceRole };

// moveCost: points to enter the hex, null = nobody can
// cover: percent less damage from attacks at a distance for whoever stands here, missing = none
export type TerrainDef = {
  readonly id: string;
  readonly moveCost: number | null;
  readonly cover?: number;
  // Whoever is shoved in here and cannot stand here is lost. Needs moveCost null
  readonly chasm?: true;
  // Health that it costs whoever ends a turn here or is shoved here. A shield helps against it, armour does not. Whoever
  // only passes through is careful. Not with moveCost null
  readonly harm?: number;
  // Whoever is shoved here, or rolls here, goes on until there is other ground or something in the way. Not with moveCost null
  readonly slippery?: true;
  // Heals whoever ends a turn here hurt, up to full health. That uses it up: it turns into `to`, which needs no `mends`. Not
  // while it burns, and not with moveCost null
  readonly mends?: { readonly amount: number; readonly to: string };
  // Gives way under whoever ends a turn here or is shoved here: it turns into this terrain, and if that is a chasm, whoever
  // stands here is lost. Not with moveCost null
  readonly gives?: string;
  // A gate: there are two hexes of it on the board, and whoever comes to rest on one comes out of the other, if that is free. It
  // does nothing else, and not with moveCost null
  readonly leads?: true;
  // A current: whoever ends a turn here or is shoved here is taken along, so many hexes. `to`: 0 = east, then counter-clockwise
  // in steps of 60 degrees. It does nothing else, and not with moveCost null. To be seen only in three dimensions so far
  readonly flows?: { readonly to: number; readonly distance: number };
  // After each `every` rounds it grows onto all ground of the kind `onto` beside it, unless something stands or burns there
  readonly spreads?: { readonly every: number; readonly onto: string };
  // As soon as fire reaches it, all of it that hangs together turns into `to`, and burns with everything around it. `to` does not burn
  readonly burns?: BurnDef & { readonly to: string };
};

// The ground that a blast has struck is on fire: it does the same harm as `harm` of a terrain, the higher one counts.
// rounds: how many more after this one
export type BurnDef = { readonly harm: number; readonly rounds: number };

// All ground up to `radius` hexes around changes or burns, not below whoever does it. `to`: terrain that everybody can stand on
export type UpheavalDef = { readonly radius: number } & (
  | { readonly to: string; readonly burn?: undefined }
  | { readonly burn: BurnDef; readonly to?: undefined }
);

// Nobody can enter its hex, nobody is stopped from attacking across it. Without further values it is only in the way
export type ObstacleDef = {
  readonly id: string;
  // Percent less damage from attacks at a distance for whoever stands right behind it, seen from the attacker
  readonly shelter?: number;
  // Whoever stands next to it can kick it away, so many hexes far
  readonly roll?: number;
  // Goes off when it rolls against something, when it is shot at, or when another blast reaches it. Hits friend and foe
  readonly blast?: { readonly radius: number; readonly attack: number; readonly burn?: BurnDef };
  // A blast sweeps it away
  readonly breaks?: true;
  // Made of wood: as soon as fire reaches its hex it burns down, and that hex and all around it are on fire like this
  readonly burns?: BurnDef;
  // Health that it costs whoever is shoved against it, also from right beside it. A shield helps, armour does not
  readonly crash?: number;
  // Two terrains. Whoever stands next to it can pull it, once: everywhere on the board one becomes the other, and the other way
  // round. Both have to be ground that everybody can stand on
  readonly lever?: readonly [string, string];
  // Whoever stands next to it can open it, once: this is for their side, and only the caller of the battle knows what for
  readonly loot?: Amounts;
  // Whoever stands next to it can free who is inside, once: from the next round on that one fights for their side, with so many
  // percent of its health. Which unit it is depends on their faction, by its id
  readonly captive?: { readonly units: Readonly<Record<string, string>>; readonly health: number };
  // Whoever stands next to it can fire it: a bolt flies straight away from them, up to `reach` hexes behind it, and hits friend and
  // foe on its way with `attack`. Obstacles and higher ground stop it. `leaves`: the obstacle that it is afterwards
  readonly fires?: { readonly reach: number; readonly attack: number; readonly leaves: string };
};

// By resource id, integers
export type Amounts = Readonly<Record<string, number>>;

// What a faction can do once in a battle, besides the turn of whoever gives it. shield: own squads that stand beside
// another own one. heal: all own ones. reload: all abilities of the own ones are ready. strike: enemies beside an own squad lose
// so much, past the armour. poison: enemies that are hurt. burn: the ground below all enemies. guard:
// all own ones defend until their next turn. repel: enemies beside an own squad are pushed away from it, so many hexes
export type OrderDef = { readonly id: string } & (
  | { readonly use: "shield" | "heal"; readonly amount: number }
  | { readonly use: "reload" | "guard" }
  | { readonly use: "repel"; readonly distance: number }
  | { readonly use: "strike"; readonly harm: number }
  | { readonly use: "poison"; readonly amount: number; readonly turns: number }
  | ({ readonly use: "burn" } & BurnDef)
);

// For whoever has cleared the field, one of several on offer. Text: "boon.<id>". shield: for everybody. heal: percent of full
// health, for everybody. revive: the strongest who has fallen comes back with so many percent. orders: so many more to give.
// item: for the squad whose turn it is, if it carries nothing yet
export type BoonDef = { readonly id: string } & (
  | { readonly use: "shield"; readonly amount: number }
  | { readonly use: "heal" | "revive"; readonly percent: number }
  | { readonly use: "orders"; readonly count: number }
  | { readonly use: "item"; readonly item: string }
);

export type FactionDef = {
  readonly id: string;
  // Only in battles that allow orders, and only one of them in each battle: the first, or the one that was chosen. Text: "order.<id>"
  readonly orders?: readonly OrderDef[];
  // Nobody plays it: it only guards places, and is an enemy of everyone
  readonly neutral?: true;
  // Each city brings this every day, whatever is built in it
  readonly income?: Amounts;
  // Percent points off the price of everything it trades
  readonly trade?: number;
};

// A squad is one of these on the board (GAME_DESIGN §5, §6). All values are integers.
export type UnitDef = {
  readonly id: string;
  readonly health: number;
  readonly attack: number;
  readonly armour: number;
  // Movement points per turn, spent on the moveCost of the terrain
  readonly speed: number;
  // By terrain id: what this unit pays instead of the moveCost, e.g. a swimmer in water
  readonly moveCosts?: Readonly<Record<string, number>>;
  // Higher acts earlier
  readonly initiative: number;
  // Distance of the normal attack in hexes, 1 = only neighbours
  readonly range: number;
  // To recruit it in a city, missing = nothing. In a ladder also what it costs a squad to become this
  readonly cost?: Amounts;
  // Used up every day on the world map
  readonly upkeep?: Amounts;
  // With so much experience a squad can become one of these, in a city that has them to hire
  readonly evolves?: { readonly to: readonly string[]; readonly experience: number };
  // Nobody can shove it
  readonly steady?: true;
  // Percent more damage when it has less than half of its health, instead of the usual less
  readonly fury?: number;
  // What becomes of the ground around it when it falls below half of its health
  readonly upheaval?: UpheavalDef;
  // What sets it apart from the others that the same unit can become. Text: "talent.<id>", shared by many units
  readonly talent?: string;
  // One or two (GAME_DESIGN §6). Commands name them by position
  readonly abilities?: readonly UnitAbilityDef[];
};

// Something a squad of a ladder can carry, one piece each. Values are added to those of the unit, negative ones make it
// weaker. Texts: "item.<id>"
export type ItemDef = {
  readonly id: string;
  readonly cost: Amounts;
  readonly health?: number;
  readonly attack?: number;
  readonly armour?: number;
  readonly speed?: number;
  readonly range?: number;
  readonly initiative?: number;
  // One more, besides those of the unit
  readonly ability?: UnitAbilityDef;
  // Only for whoever attacks from afar anyway
  readonly far?: true;
};

// Catalogue in core/battle/abilities.ts. range: 0 = only itself, missing = range of the normal attack
export type AbilityDef = { readonly range?: number } & (
  | { readonly use: "pull" | "push"; readonly distance: number }
  // Only terrain listed in `from` can be changed, for the rest of the battle
  | { readonly use: "changeTerrain"; readonly from: readonly string[]; readonly to: string }
  // Absorbs this much damage, stays until used up
  | { readonly use: "shield"; readonly amount: number }
  | { readonly use: "heal"; readonly amount: number }
  // Health lost at the start of each of the next `turns` turns
  | { readonly use: "poison"; readonly amount: number; readonly turns: number }
  // Hits friend and foe up to `radius` hexes around the target. `attack` replaces that of the unit.
  // The range has to be given and larger than the radius, because the user must stay outside
  | {
      readonly use: "blast";
      readonly range: number;
      readonly radius: number;
      readonly attack: number;
      readonly burn?: BurnDef;
    }
  // Enemies cannot enter the target and `spread` hexes to each side of it, in an arc around the user, until `rounds`
  // more rounds are over. Not where one of them stands
  | { readonly use: "barrier"; readonly spread: number; readonly rounds: number }
  // Lies on free ground until an enemy comes onto it: that costs so much health, and they get no further
  | { readonly use: "trap"; readonly harm: number }
);

// reload: own turns the ability pauses after each use, missing = none. Spells have their price instead
export type UnitAbilityDef = AbilityDef & { readonly reload?: number };

// An ability of the catalogue that costs spell power. Its range counts from the hero, like that of an ability.
export type SpellDef = AbilityDef & { readonly id: string; readonly cost: number };

// Fights on the board like a unit (GAME_DESIGN §5), so its id must not be the id of a unit
export type HeroDef = UnitDef & {
  // To hire them in a city as another hero. Missing = only there from the beginning, if a world starts with them
  readonly cost?: Amounts;
  readonly faction: string;
  // Spell power for a whole battle, it does not come back during one
  readonly power: number;
  // Movement points for one day on the world map, spent like speed in a battle
  readonly march: number;
  // How many hexes far the hero sees on the world map
  readonly sight: number;
  // One or two spell ids
  readonly spells: readonly string[];
};

// What the heroes of a faction can learn (GAME_DESIGN §5). In each path one after the other, in the order of the pack
export type SkillPath = "war" | "magic" | "world";
export type SkillDef = {
  readonly id: string;
  readonly faction: string;
  readonly path: SkillPath;
  // Every squad of the hero, themselves included, begins a battle with this shield
  readonly shield?: number;
  // Percent more experience for the squads
  readonly teach?: number;
  // Spell power for each battle
  readonly power?: number;
  // Percent of full health that hero and squads get back every morning, wherever they are
  readonly heal?: number;
  // Movement points for each day
  readonly march?: number;
  // Hexes that the hero sees further
  readonly sight?: number;
  // Every day
  readonly income?: Amounts;
};

// One string per row, one token per hex: legend letter + height 0–3, e.g. "s0 s0 c1".
// Every second row (index 1, 3, …) is drawn half a hex to the right.
export type MapDef = {
  readonly id: string;
  readonly legend: Readonly<Record<string, string>>;
  readonly rows: readonly string[];
  // For battles only. Positions from 0
  readonly obstacles?: readonly {
    readonly obstacle: string;
    readonly column: number;
    readonly row: number;
  }[];
};

// A place whose board is drawn anew for each battle (core/battle/board.ts), and shares its ids and texts with the maps.
// Turned half way around it is the same, so that neither side has the better ground. That needs an even number of rows.
export type BoardDef = {
  readonly id: string;
  readonly columns: number;
  readonly rows: number;
  // Everywhere else
  readonly ground: string;
  // Drawn in this order: what needs most room comes first
  readonly features: readonly BoardFeatureDef[];
  // The hexes around the middle are a circle: whoever has more squads in it when a round ends gets a point, and with so
  // many the victory. Nothing else is put there. Missing = only routing everybody wins.
  // apart: three smaller ones instead, one in the middle and one towards each end of the line. Whoever holds more of them
  // gets the point. Needs ten rows
  readonly circle?: { readonly points: number; readonly apart?: true };
  readonly strikes?: StrikesDef;
  readonly rhythm?: RhythmDef;
  readonly wind?: WindDef;
  readonly mist?: MistDef;
  // Not together with captains: the strongest could be on their way
  readonly reserves?: ReservesDef;
  // The battle is lost as soon as the captain falls: the strongest of each side, unless the player appoints somebody else.
  // They begin with so much more shield. To be seen on the board only in three dimensions so far
  readonly captains?: { readonly shield: number };
};
// After every so many rounds one terrain becomes the other everywhere on the board, and the other way round. Both have to be ground
// that everybody can stand on. Whoever stands where it hurts then pays at once
export type RhythmDef = { readonly every: number; readonly swap: readonly [string, string] };
// After every so many rounds a gust moves everybody `force` hexes, unless they defend, are `steady` or stand behind something.
// blows: the ways it takes, one after the other (0 = east, then on against the clock), each followed by its opposite, because the
// board is the same for both sides only when it is turned. Which of them comes first is a matter of chance
export type WindDef = { readonly every: number; readonly force: number; readonly blows: readonly number[] };
// The air is clear for so many rounds, then mist lies there for as many, and so on. While it does, no attack, ability or spell
// goes further than `sight` hexes, not even from high ground
export type MistDef = { readonly every: number; readonly sight: number };
// Of each side one of every `part` squads, the fastest, comes only when round `from` begins, in the middle of a long edge: the
// attackers at the one, the defenders at the other
export type ReservesDef = { readonly from: number; readonly part: number };
// Stones fall from the sky at the end of each round `from` … `until`: so many pairs of patches, from … to, each of so many
// hexes. They are announced when the round begins. harm: health it costs whoever is still there, a shield helps, armour does not.
// The ground turns into `to`, which everybody can stand on
export type StrikesDef = {
  readonly from: number;
  readonly until: number;
  readonly count: readonly [number, number];
  readonly size: readonly [number, number];
  readonly harm: number;
  readonly to: string;
};
// height: 1 = a hill, one level above everything else. Missing = level ground
export type BoardFeatureDef = {
  // Pairs, from … to: one for each side
  readonly count: readonly [number, number];
  // Hexes that hang together, from … to. Missing = one
  readonly size?: readonly [number, number];
  // Where it begins, counted from the edge of the side it belongs to: from 3, where nobody is deployed, to the middle.
  // No part of it is closer to an edge than the first number
  readonly columns: readonly [number, number];
  // One hex in each row, across the way to the enemy. Missing = in any direction
  readonly upright?: true;
} & (
  | {
      readonly terrain: string;
      readonly height?: 1;
      readonly obstacle?: undefined;
      // For currents: the terrain of the other half, which flows the other way
      readonly turned?: string;
    }
  | {
      readonly obstacle: string;
      readonly terrain?: undefined;
      readonly height?: undefined;
      readonly turned?: undefined;
    }
);

// A kind of place on the world map that can be taken by entering it
export type OutpostDef = {
  readonly id: string;
  // For whoever holds it, every day
  readonly income: Amounts;
};

// Something to find on the world map (GAME_DESIGN §4.2). A hero who stands there picks one of two or three choices,
// then it is gone. Texts: "find.<id>", "find.<id>.text", and "find.<id>.<choice>" for the button
export type FindDef = { readonly id: string; readonly choices: readonly ChoiceDef[] };
// The player sees all of this before choosing
export type ChoiceDef = {
  readonly id: string;
  readonly cost?: Amounts;
  readonly give?: Amounts;
  // Percent of full health for hero and squads. `hurt` never takes the last point
  readonly heal?: number;
  readonly hurt?: number;
  // For hero and squads
  readonly experience?: number;
  // How many hexes around are explored
  readonly reveal?: number;
  // A squad that comes along: the unit for each faction
  readonly joins?: Readonly<Record<string, string>>;
};

// Something a city can have (GAME_DESIGN §4.5). It fills one of its slots for good
export type BuildingDef = {
  readonly id: string;
  readonly faction: string;
  readonly branch: "economy" | "military" | "lore";
  readonly cost: Amounts;
  // Mornings until it stands
  readonly days: number;
  // Another building that has to stand before
  readonly needs?: string;
  // Grows out of this building instead: needs it, fills no slot of its own, and only one can grow out of each
  readonly extends?: string;
  readonly income?: Amounts;
  // Units that can be hired here
  readonly recruits?: readonly string[];
  // Who defends the city because of this building, if not the first of those
  readonly militia?: string;
  // Percent of full health that whoever rests here gets back on top of the usual
  readonly heal?: number;
  // Hexes that the city sees further
  readonly sight?: number;
  // Movement points for every hero of the faction
  readonly march?: number;
};

// A world map to conquer (GAME_DESIGN §4). Written like the map of a battle, which it never is. Positions from 0.
export type WorldDef = MapDef & {
  // One for each faction that can be played here, in the order of their turns
  readonly starts: readonly WorldStartDef[];
  // What everyone begins with
  readonly purse: Amounts;
  // Whoever holds one holds the region around it
  readonly outposts: readonly { readonly outpost: string; readonly column: number; readonly row: number }[];
  // Free cities that belong to a neutral faction until somebody takes them. Guards on the same hex defend them
  readonly cities: readonly WorldCityDef[];
  // Whoever wants their hex has to beat them
  readonly guards: readonly WorldGuardDef[];
  // Where something can be found, also below guards
  readonly finds: readonly { readonly find: string; readonly column: number; readonly row: number }[];
  // The map for a battle, by the terrain it is fought for
  readonly grounds: Readonly<Record<string, string>>;
};
export type WorldCityDef = {
  // A neutral one
  readonly faction: string;
  readonly column: number;
  readonly row: number;
  readonly slots: number;
};
export type WorldGuardDef = {
  // A neutral one
  readonly faction: string;
  readonly column: number;
  readonly row: number;
  // Units by id, the strongest first: it stands for all of them on the map
  readonly squads: readonly string[];
  // For whoever beats them
  readonly reward?: Amounts;
  // They keep up with the attacker: others of their kinds join them until they have this percentage of the might of
  // that army. Missing = they stay as they are
  readonly match?: number;
};
// A world map that is drawn anew for every game, from a seed (core/world/draw.ts). Needs the text "world.<id>" like the
// hand-made ones
export type WorldRecipeDef = Pick<WorldDef, "id" | "purse" | "grounds"> & {
  readonly columns: number;
  readonly rows: number;
  // Where the starts can lie, in percent of columns and rows: one of these is chosen, and who gets which spot is a matter
  // of chance as well
  readonly layouts: readonly (readonly (readonly [number, number])[])[];
  // The ground from the lowest to the highest. `share`: how much of the map, compared with the others. Which of the
  // terrains lies where changes in wide patches
  readonly layers: readonly {
    readonly share: number;
    readonly height: number;
    readonly terrain: readonly string[];
  }[];
  readonly starts: readonly (Omit<WorldStartDef, "column" | "row"> & {
    // Below the city and around it
    readonly ground: string;
    readonly height: number;
    // Raises the land around, below 0 it sinks. Hills and hollows differ by up to 3000
    readonly lift: number;
  })[];
  // Each faction gets all of these. `way`: from their start, in hundredths of a day of their first hero
  readonly near: readonly (RecipePlace & { readonly way: readonly [number, number] })[];
  // About as far for everyone
  readonly middle: readonly RecipePlace[];
};
// One of the three, or only guards
export type RecipePlace = {
  readonly outpost?: string;
  readonly find?: string;
  readonly city?: Pick<WorldCityDef, "faction" | "slots">;
  readonly guard?: Omit<WorldGuardDef, "column" | "row">;
};
// Where the city of a faction stands. Its first hero waits there.
export type WorldStartDef = {
  readonly faction: string;
  readonly column: number;
  readonly row: number;
  // Of the city: how many buildings it can have, and those that stand already
  readonly slots: number;
  readonly buildings: readonly string[];
  readonly hero: string;
  // Units by id
  readonly squads: readonly string[];
};

// Needs the text "module.<name>": what this story calls it
export type ModuleDef = TerrainCycleDef | NeutralSpawnsDef | RitualDef;

// A second way to win: whoever holds enough of these outposts for long enough. Everyone hears of it and can stop it
export type RitualDef = {
  readonly module: "ritual";
  // Ids of outposts
  readonly outposts: readonly string[];
  readonly hold: number;
  // Mornings after the first one on which they are held
  readonly days: number;
};

// On a calendar everyone knows, low ground changes its terrain for some days and then changes back. Texts for the
// moments in which it does: "module.terrainCycle.begins" and "module.terrainCycle.ends"
export type TerrainCycleDef = {
  readonly module: "terrainCycle";
  // The day on which it happens for the first time, and how many days lie between two beginnings
  readonly first: number;
  readonly every: number;
  readonly days: number;
  // It reaches all ground up to this height. One level more after every `rise` times, up to `most`; missing = never
  readonly height: number;
  readonly rise?: number;
  readonly most?: number;
  // What becomes of each terrain, by id. Others stay as they are
  readonly to: Readonly<Record<string, string>>;
  // Percent of full health lost each morning by whoever stands there outside of an own city, never the last point.
  // Units with own moveCosts for the new terrain are at home there and lose nothing
  readonly harm: number;
};

// Whenever the terrain cycle ends, something to find lies on the ground it has changed, partly with neutral guards on
// it. What nobody has fetched is gone when the next cycle begins. Text for the morning: "module.neutralSpawns.appear"
export type NeutralSpawnsDef = {
  readonly module: "neutralSpawns";
  // How many places each time, and how many of them are guarded
  readonly count: number;
  readonly guarded: number;
  // Ids, one of them by chance for each place
  readonly finds: readonly string[];
  // A neutral one
  readonly faction: string;
  // The first time guards are the first of these, then the second …, at last always the last one. Units by id, the
  // strongest first
  readonly armies: readonly (readonly string[])[];
  // For whoever beats the guards
  readonly reward?: Amounts;
};

// A battle that can be chosen on its own: who stands where on which map. Positions as in the rows of the map, from 0.
export type BattleDef = {
  readonly id: string;
  readonly map: string;
  // Teaches one thing. Stands in the list of practice battles, in the order of the pack, and needs the text
  // "battle.<id>.lesson"
  readonly practice?: boolean;
  // To be won by the attackers in the first round, while the defenders only strike back, and without luck. Stands in the list of
  // puzzles instead. scripts/agent/puzzles.mjs says whether it can be solved. Needs the text "battle.<id>.lesson" as well
  readonly puzzle?: boolean;
  // As in BoardDef
  readonly captains?: { readonly shield: number };
  readonly rhythm?: RhythmDef;
  readonly wind?: WindDef;
  readonly mist?: MistDef;
  readonly attacker: BattleSideDef;
  readonly defender: BattleSideDef;
};
export type BattleSideDef = {
  readonly faction: string;
  // Units and heroes by id
  // health: missing = unhurt
  readonly squads: readonly {
    readonly unit: string;
    readonly column: number;
    readonly row: number;
    readonly health?: number;
  }[];
};

// Battles one after the other, each harder than the last, without a world map (GAME_DESIGN §6). The player leads one of
// the armies and meets the others.
export type LadderDef = {
  readonly id: string;
  // Units of each faction by role: the same position is the same role everywhere
  readonly armies: Readonly<Record<string, readonly string[]>>;
  // For each squad that is still standing after a victory, and for everyone after a defeat, so that nobody gets stuck
  readonly experience: { readonly victory: number; readonly defeat: number };
  // By faction: who leads it in battles with `boss`. Nobody can recruit them
  readonly bosses?: Readonly<Record<string, string>>;
  // Squads at most
  readonly limit: number;
  // What the player has at the beginning, and what a defeat brings, so that nobody gets stuck. Prices: `cost` of a unit
  readonly start: Amounts;
  readonly consolation: Amounts;
  // How hard the next battle shall be, chosen before each. The first one is the usual
  readonly challenges: readonly LadderChallengeDef[];
  readonly steps: readonly LadderStepDef[];
  // Percent of what a squad has cost so far that comes back when it is let go. Missing = everybody stays
  readonly refund?: number;
  // How two squads become one. Missing = they never do
  readonly merge?: LadderMergeDef;
  // Roles that can only be recruited after so many victories, counted over all games. They join from battle `from` on
  // (1 = the first), besides the roles of the step. Enemies may have them at any time
  readonly unlocks?: readonly LadderUnlockDef[];
  // What can be bought for the squads, each piece once, from battle `from` on (1 = the first)
  readonly gear?: readonly { readonly item: string; readonly from: number }[];
  // What squads on the highest rank go on learning. Missing = nothing
  readonly levels?: LadderLevelsDef;
  // By faction: proper names for the squads, the same in every language. Squads keep the position, so add only at the end.
  // At least `limit` of them. With names squads also remember their deeds. Missing = squads are only what they are
  readonly names?: Readonly<Record<string, readonly string[]>>;
  // Goals that a battle can fulfil, each once. They bring nothing else. Text: "badge.<id>". Missing = none
  readonly badges?: readonly BadgeDef[];
  // Another place and another faction for the next battle, to choose from battle `from` on and in every division, but not where
  // a boss is waiting. maps: with room for all enemies. Missing = one way only
  readonly ways?: { readonly from: number; readonly maps: readonly string[] };
  // What the player can stake something on before a battle. Missing = nothing
  readonly wagers?: LadderWagersDef;
  // What comes after the last battle, again and again with the same army. Missing = nothing
  readonly division?: LadderDivisionDef;
  // From this round on the edge of every board changes, ring by ring. Missing = never
  readonly closing?: ClosingDef;
  // What is different in all battles of a division, a law for each one in turn. They can be chosen in free battles too.
  // Text: "law.<id>" and "law.<id>.info". Missing = every division is like the others
  readonly laws?: readonly LadderLawDef[];
  // One of the laws holds in a single battle, in so many of 100, from battle `from` on (1 = the first) and in every division, there
  // besides the law of the division. Not where a boss is waiting. Missing = never
  readonly twists?: { readonly from: number; readonly chance: number };
  // How the enemies fight, for so many of 100 battles, from battle `from` on and in every division. Not where a boss is waiting.
  // Missing = they always come as the step says
  readonly doctrines?: {
    readonly from: number;
    readonly chance: number;
    readonly kinds: readonly LadderDoctrineDef[];
  };
  // Put on the board of a battle on top of its own things, from battle `from` on (1 = the first) and in every division, in so
  // many of 100 battles. features: obstacles with `loot`, for the purse of whoever wins the battle. Missing = never
  readonly treasure?: {
    readonly from: number;
    readonly chance: number;
    readonly features: readonly BoardFeatureDef[];
  };
  // One battle against wave after wave, with an army for the budget of `custom`. The next one comes when the last one is beaten, and
  // after `every` rounds in any case. rest: health for everybody who has cleared the field. first, more: what the first wave
  // costs, and each further one more. boss: every so many waves a leader comes too. places: one of them by chance. Needs `custom`
  // and `bosses`. Missing = none
  readonly onslaught?: {
    readonly waves: number;
    readonly every: number;
    readonly rest: number;
    readonly first: Amounts;
    readonly more: Amounts;
    readonly boss: number;
    // Boons to choose one from after each cleared wave, drawn from all of the story. Missing = none
    readonly boons?: number;
    readonly places: readonly string[];
  };
  // Factions can give their orders, once in each battle, from battle `from` on (1 = the first), in every division and in free
  // battles. Needs an order for every faction. From battle `choice` on the player chooses among those of the
  // faction, and the enemies can come with any of theirs. Missing = never
  readonly orders?: { readonly from: number; readonly choice: number };
  // Battles outside of the ladder, by size: any faction against any other, everywhere the ladder leads. Missing = none
  readonly free?: readonly LadderFreeDef[];
  // One more size: the player puts the army together, up to `limit` squads for this budget. It begins with `squads`. Prices: `cost`
  // of the units, all ranks before included, so every unit of the armies needs one. Needs `free`. Text: "free.<id>"
  readonly custom?: Pick<LadderFreeDef, "id" | "squads"> & { readonly budget: Amounts };
};
// The catalogue of goals (core/ladderBadges.ts), all of them within one battle
export type BadgeDef = {
  readonly id: string;
  readonly goal: // Enemies: shoved into a chasm; hit by what goes off in one turn; hurt by one lever; routed by the ground; routed by
  // one squad
    | { readonly of: "chasm" | "blast" | "lever" | "ground" | "routed"; readonly count: number }
    // Rout a leader, win by points
    | { readonly of: "leader" | "circle" }
    // Win without losing anybody, or by the end of a round, against at least so many
    | { readonly of: "unhurt"; readonly foes: number }
    | { readonly of: "fast"; readonly rounds: number; readonly foes: number }
    // Win against so many more
    | { readonly of: "outnumbered"; readonly by: number }
    // Win the last battle of the series (0) or of this division
    | { readonly of: "finish"; readonly division: number };
};
// Offered from battle `from` on (1 = the first), so many at once, drawn from those that the board and the enemies allow. The
// prize is all that comes back, so more than the stake. Without "outnumbered" and "finish"
export type LadderWagersDef = {
  readonly from: number;
  readonly offers: number;
  readonly stake: Amounts;
  readonly goals: readonly LadderWagerDef[];
};
export type LadderWagerDef = BadgeDef & { readonly prize: Amounts };
// When the round `from` begins, the outermost ring of the board turns into `to`, with each further round the next one,
// up to the middle. `to` has `harm`, and everybody can stand on it
export type ClosingDef = { readonly from: number; readonly to: string };
// Both sides come with these, each with its own units, and with their leaders if `boss`. Text: "free.<id>"
export type LadderFreeDef = {
  readonly id: string;
  readonly squads: LadderStepDef["foes"];
  readonly boss?: true;
};
// At least one of them, always for both sides. shield: more at the beginning, for everybody. closing: instead of that of the
// ladder. features: put on every board after its own, as far as there is room
export type LadderLawDef = {
  readonly id: string;
  readonly shield?: number;
  /** So many more orders for each side, wherever there are any. */
  readonly orders?: number;
  /** Everybody begins without so many percent of their health. */
  readonly wounds?: number;
  /** Nobody can use an ability in their first turns, so many. */
  readonly silence?: number;
  readonly closing?: ClosingDef;
  // Not on boards that have stones of their own
  readonly strikes?: StrikesDef;
  // Not on boards that have a wind of their own
  readonly wind?: WindDef;
  // Not on boards that have mist of their own
  readonly mist?: MistDef;
  // Not on boards with captains or with reserves of their own
  readonly reserves?: ReservesDef;
  // Not on boards that have a rhythm of their own. The ground for it comes with `features`
  readonly rhythm?: RhythmDef;
  // Not on boards with captains of their own, with a circle or with reserves
  readonly captains?: { readonly shield: number };
  readonly features?: readonly BoardFeatureDef[];
};
// Roles instead of those of the step, in turn and from the highest rank down: as many enemies, but another plan. Text:
// "doctrine.<id>" and "doctrine.<id>.info", which says what helps against it. features: what the plan needs on the board, on
// top of its own things and in pairs like those
export type LadderDoctrineDef = {
  readonly id: string;
  readonly roles: readonly number[];
  readonly features?: readonly BoardFeatureDef[];
  // A quarter of the army for something else. numbers: they come a rank lower, and as many beginners with them. ranks: the lowest
  // quarter stays at home, and twice as many of the others come a rank higher
  readonly trade?: "numbers" | "ranks";
  // They come with the roles of the player's own army, whoever has the highest rank first. `roles` then does not matter
  readonly mirror?: true;
};
// Two squads of different roles, both at least on the rank `from`, become one of `role` on the rank `to`. Only where that
// role can be recruited as well, and never with one that has it already
export type LadderMergeDef = {
  readonly role: number;
  readonly from: number;
  readonly to: number;
  readonly cost: Amounts;
};
// Each level costs experience and money and brings so much more shield at the beginning of each battle, up to `most`
export type LadderLevelsDef = {
  readonly experience: number;
  readonly cost: Amounts;
  readonly shield: number;
  readonly most: number;
};
// level: how many levels the enemies are higher with each division, the first one included. They have no upper limit.
// raised: percent of them that come one rank higher, with each division after the first
export type LadderDivisionDef = {
  readonly level: number;
  readonly raised: number;
  readonly steps: readonly LadderStepDef[];
};
export type LadderUnlockDef = { readonly role: number; readonly wins: number; readonly from: number };
// raised: percent of the enemies that come one rank higher, the lowest first, rounded down. Where that is nobody, only
// the usual one is offered. reward: percent of that of the step
export type LadderChallengeDef = { readonly id: string; readonly raised: number; readonly reward: number };
export type LadderStepDef = {
  // A map or a board
  readonly map: string;
  // It can be at one of these instead: drawn for each game and each division, and none of them twice while there are others.
  // Missing = always there
  readonly others?: readonly string[];
  // Roles that can be recruited from this battle on
  readonly joins: readonly number[];
  // For the victory
  readonly reward: Amounts;
  // The leader of the enemies comes too, besides `foes`. Needs `bosses`
  readonly boss?: true;
  // rank: 1 = as in `armies`, 2 = what that evolves into, …
  readonly foes: readonly { readonly role: number; readonly rank: number }[];
};

// Keys: "story.name", "<kind>.<id>", e.g. "terrain.sand". English is required, it stands in for missing languages.
export type TextTable = Readonly<Record<string, string>>;
export type StoryTexts = { readonly en: TextTable; readonly [language: string]: TextTable };

export type StoryLook = {
  readonly theme: Theme;
  // Look key → file in the pack's look/ folder. A key without a file gets a neutral token.
  readonly assets: Readonly<Record<string, string>>;
  // By look key, e.g. "unit.archer". Without one the squad is a neutral token.
  readonly figures?: Readonly<Record<string, FigureDef>>;
  // With them battles are shown in three dimensions. Then every unit and every obstacle needs a model
  readonly models?: ModelsLook;
  // Without them battles are silent
  readonly sounds?: SoundsLook;
  // Without it there is no music
  readonly music?: MusicLook;
};

// Colours as "#rrggbb": CSS and Phaser both read them
export type Colour = `#${string}`;
// What menus need. Buttons write `surface` on `accent`. `highlight` marks whose turn it is: unlike any faction or ground,
// always with a line in `text` around it.
export type ThemeBasics = {
  readonly font: string;
  readonly colours: Readonly<
    Record<"background" | "surface" | "text" | "muted" | "accent" | "highlight", Colour>
  >;
};
// What the ground is made of. Catalogue in view/textures.ts, the names also in scripts/lib/story-checks.mjs. Waves move
export type GroundTexture =
  "ripples" | "waves" | "cracks" | "plates" | "branches" | "stones" | "reeds" | "barbs";
export type TerrainLook = {
  readonly fill: Colour;
  // Edges, contour lines and the dark strokes of the texture
  readonly line: Colour;
  // Missing = smooth
  readonly texture?: GroundTexture;
  // The rest only in three dimensions. Mirrors the sky
  readonly shiny?: true;
  // What it looks like from close by. Missing = grains and blotches
  readonly surface?: Surface;
  // A second colour, in wide patches that run over several hexes. Missing = a little of `line`
  readonly other?: Colour;
  // Small things on it. Missing = those of the texture
  readonly grows?: readonly Growth[];
  // Colours of flowers
  readonly bloom?: readonly Colour[];
};
// Catalogue in view3d/surfaces.ts
export type Surface =
  | "plain"
  | "blades"
  | "clumps"
  | "slabs"
  | "cobbles"
  | "crust"
  | "embers"
  | "floes"
  | "drifted"
  | "soft"
  | "boards"
  | "mesh";
// Catalogue in view3d/growth.ts
export type Growth =
  "reeds" | "tufts" | "flowers" | "stones" | "pebbles" | "barbs" | "branches" | "bushes" | "mounds";
export type Theme = ThemeBasics & {
  // By terrain id and faction id
  readonly terrain: Readonly<Record<string, TerrainLook>>;
  readonly factions: Readonly<Record<string, { readonly colour: Colour }>>;
};

// stories/index.json: enough for a menu, without loading a story
export type StoryIndexEntry = {
  readonly id: string;
  readonly version: string;
  // By language
  readonly name: Readonly<Record<string, string>>;
  readonly intro: Readonly<Record<string, string>>;
  readonly theme: ThemeBasics;
  // Folder of story.json and its files, relative to stories/. Contains a hash, so it can be cached for good.
  readonly path: string;
};
