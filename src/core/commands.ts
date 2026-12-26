// Everything that can be asked of the game and everything it can answer (ARCHITECTURE §5).
import type { Amounts } from "../story/types.ts";
import type { Side, Squad, SquadId } from "./battle/state.ts";
import type { Hex } from "./hex.ts";
import type { GameState } from "./state.ts";
import type { WorldCommand, WorldEvent } from "./world/commands.ts";

export type BattleCommand =
  | { readonly type: "moveSquad"; readonly squad: SquadId; readonly to: Hex }
  | { readonly type: "attack"; readonly squad: SquadId; readonly target: SquadId }
  /** `ability` is the position in the list of the unit, `target` the hex of a squad or the hex to change. */
  | {
      readonly type: "useAbility";
      readonly squad: SquadId;
      readonly ability: number;
      readonly target: Hex;
    }
  /** Kicks away what stands next to the squad, or shoots at what stands further off. */
  | { readonly type: "hitObstacle"; readonly squad: SquadId; readonly target: Hex }
  /** `spell` is an id, `target` a hex as with abilities. */
  | {
      readonly type: "castSpell";
      readonly squad: SquadId;
      readonly spell: string;
      readonly target: Hex;
    }
  /** The one of its faction. The turn of the squad goes on. */
  | { readonly type: "giveOrder"; readonly squad: SquadId }
  /** One of those on offer. The turn goes on as well. */
  | { readonly type: "takeBoon"; readonly squad: SquadId; readonly boon: string }
  /** Lets the others of this round go first. Only before the move, and once per round. */
  | { readonly type: "wait"; readonly squad: SquadId }
  /** Without a move before it, the squad defends itself. */
  | { readonly type: "endTurn"; readonly squad: SquadId }
  /** The whole side of the squad gives up the battle. */
  | { readonly type: "retreat"; readonly squad: SquadId };
export type Command = BattleCommand | WorldCommand;

export type BattleEvent =
  /** `path` contains start and goal. */
  | { readonly type: "squadMoved"; readonly squad: SquadId; readonly path: readonly Hex[] }
  /** `absorbed` went into the shield, `damage` got through, `health` is what the target has left. */
  | {
      readonly type: "squadHit";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
      readonly counter: boolean;
    }
  /** Comes before the events of the effect. `power` is what the hero has left. */
  | {
      readonly type: "spellCast";
      readonly squad: SquadId;
      readonly spell: string;
      readonly target: Hex;
      readonly power: number;
    }
  /** Pulled or pushed. `path` contains start and goal. */
  | {
      readonly type: "squadShoved";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly path: readonly Hex[];
    }
  /** Through a gate, right after it has moved or was shoved onto it. */
  | { readonly type: "squadPassed"; readonly squad: SquadId; readonly from: Hex; readonly to: Hex }
  | {
      readonly type: "squadFell";
      readonly squad: SquadId;
      /** Into a chasm: it is lost, whatever health it had. */
      readonly deep: boolean;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
    }
  | {
      readonly type: "terrainChanged";
      readonly squad: SquadId;
      readonly hex: Hex;
      readonly from: string;
      readonly to: string;
    }
  /** Under the squad that has come to rest there. A deep `squadFell` follows if nothing is left below it. */
  | {
      readonly type: "groundGave";
      readonly squad: SquadId;
      readonly hex: Hex;
      readonly from: string;
      readonly to: string;
    }
  /** Nobody of the other side can enter `hexes` until the round `until` is over. */
  | {
      readonly type: "barrierRaised";
      readonly squad: SquadId;
      readonly side: Side;
      readonly hexes: readonly Hex[];
      readonly until: number;
    }
  /** Their time is up. Comes after `roundStarted`. */
  | { readonly type: "barriersFell"; readonly hexes: readonly Hex[] }
  | {
      readonly type: "squadShielded";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly shield: number;
    }
  | {
      readonly type: "squadHealed";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly amount: number;
      readonly health: number;
    }
  | {
      readonly type: "squadPoisoned";
      readonly squad: SquadId;
      readonly target: SquadId;
      readonly damage: number;
      readonly turns: number;
    }
  /** Comes before a `squadHit` for each squad in the area. `hexes` are those on the board, `target` included. */
  | {
      readonly type: "areaStruck";
      readonly squad: SquadId;
      readonly target: Hex;
      readonly hexes: readonly Hex[];
    }
  /** Kicked. `path` contains start and goal. `lost`: it fell into a chasm there. */
  | {
      readonly type: "obstacleRolled";
      readonly squad: SquadId;
      readonly obstacle: string;
      readonly path: readonly Hex[];
      readonly lost: boolean;
    }
  /** It went off and is gone. Like `areaStruck`, it comes before the hits. `shot`: the squad has aimed at it from afar. */
  | {
      readonly type: "obstacleBurst";
      readonly squad: SquadId;
      readonly obstacle: string;
      readonly hex: Hex;
      readonly hexes: readonly Hex[];
      readonly shot: boolean;
    }
  /** Comes before a `squadHarmed` for each squad on ground that has become dangerous. */
  | {
      readonly type: "leverPulled";
      readonly squad: SquadId;
      readonly obstacle: string;
      readonly hex: Hex;
      readonly changed: readonly { readonly hex: Hex; readonly to: string }[];
    }
  /**
   * More enemies are on the board, the wave `number`. `orders`: how many the other side can give now, null if that stays as it
   * is. A `squadHealed` follows for everybody who gets a rest.
   */
  | {
      readonly type: "waveCame";
      readonly side: Side;
      readonly squads: readonly Squad[];
      readonly number: number;
      readonly orders: number | null;
    }
  /** Whoever was still on the way is on the board now. */
  | { readonly type: "reservesCame"; readonly side: Side; readonly squads: readonly Squad[] }
  /** What it does follows as events of its own, besides `ready`: squads whose abilities have all reloaded. */
  | {
      readonly type: "orderGiven";
      readonly squad: SquadId;
      readonly side: Side;
      readonly ready: readonly SquadId[];
    }
  /** Out of a chest, which is gone. */
  | {
      readonly type: "lootTaken";
      readonly squad: SquadId;
      readonly side: Side;
      readonly obstacle: string;
      readonly hex: Hex;
      readonly loot: Amounts;
    }
  /** The obstacle is gone, and `freed` stands in its place. */
  | {
      readonly type: "captiveFreed";
      readonly squad: SquadId;
      readonly side: Side;
      readonly obstacle: string;
      readonly hex: Hex;
      readonly freed: Squad;
    }
  /** `hexes`: the way of the bolt. Like `areaStruck`, it comes before the hits. `leaves`: the obstacle it is now. */
  | {
      readonly type: "engineFired";
      readonly squad: SquadId;
      readonly obstacle: string;
      readonly hex: Hex;
      readonly hexes: readonly Hex[];
      readonly leaves: string;
    }
  /**
   * The squad has fallen below half of its health, and the ground around it changes. `to`: null if it burns, then a
   * `fireSpread` follows. Comes before a `squadHarmed` for each squad that it hurts.
   */
  | {
      readonly type: "groundBroke";
      readonly squad: SquadId;
      readonly hexes: readonly Hex[];
      readonly to: string | null;
    }
  /** Undergrowth has burnt down to this terrain. Where it still burns a `fireSpread` says. */
  | { readonly type: "groundBurnt"; readonly hexes: readonly Hex[]; readonly to: string }
  /** Swept away by a blast. */
  | {
      readonly type: "obstacleBroken";
      readonly obstacle: string;
      readonly hex: Hex;
      /** By fire and not by the blast itself. */
      readonly burnt?: true;
    }
  | {
      readonly type: "poisonHurt";
      readonly squad: SquadId;
      readonly damage: number;
      readonly health: number;
    }
  /** A blast leaves the ground on fire until the round `until` is over. Comes after the hits. */
  | {
      readonly type: "fireSpread";
      readonly hexes: readonly Hex[];
      readonly harm: number;
      readonly until: number;
    }
  /** Burnt down. Comes after `roundStarted`. */
  | { readonly type: "firesOut"; readonly hexes: readonly Hex[] }
  /** The edge of the board has become dangerous. Comes after `roundStarted`. */
  | { readonly type: "ringClosed"; readonly hexes: readonly Hex[]; readonly to: string }
  /** `changed`: those of them that are `to` now. Comes after `roundStarted`, and before a `squadHarmed` for each squad below. */
  | {
      readonly type: "stonesFell";
      readonly hexes: readonly Hex[];
      readonly changed: readonly Hex[];
      readonly to: string;
    }
  /** One kind of ground has become the other by itself. Comes after `roundStarted`, and before a `squadHarmed` for each squad there. */
  | {
      readonly type: "groundTurned" | "groundGrew";
      readonly changed: readonly { readonly hex: Hex; readonly to: string }[];
    }
  /** It lies there now, or has lifted (`sight` null). Comes after `roundStarted`. */
  | { readonly type: "mistMoved"; readonly sight: number | null }
  /**
   * `to`: a place in DIRECTIONS. Comes after `roundStarted`, and before a `squadCarried` for everybody who was moved, with what
   * happened to them there.
   */
  | { readonly type: "windBlew"; readonly to: number }
  /** More squads of this side were in the circle when the round ended. Comes after `roundStarted`. */
  | {
      readonly type: "pointWon";
      readonly side: Side;
      readonly points: number;
      readonly needed: number;
    }
  /** By the ground it was shoved to or has ended its turn on. */
  | {
      readonly type: "squadHarmed";
      readonly squad: SquadId;
      /** Null: by the fire on it. */
      readonly terrain: string | null;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
    }
  /**
   * `orders`: how many more its side can give. `changed`: whole squads that have come back or carry something now. Shields and
   * health of others follow as events of their own.
   */
  | {
      readonly type: "boonTaken";
      readonly squad: SquadId;
      readonly side: Side;
      readonly boon: string;
      readonly orders: number;
      readonly changed: readonly Squad[];
    }
  /** By a current or the wind. */
  | { readonly type: "squadCarried"; readonly squad: SquadId; readonly path: readonly Hex[] }
  /** Shoved against something that hurts. */
  | {
      readonly type: "squadCrashed";
      readonly squad: SquadId;
      /** Who has done it, if the squad was right beside it: then no way comes before. */
      readonly by: SquadId | null;
      readonly obstacle: string;
      readonly hex: Hex;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
    }
  | {
      readonly type: "trapSet";
      readonly squad: SquadId;
      readonly side: Side;
      readonly hex: Hex;
      readonly harm: number;
    }
  /** `squad` was caught in it, and it is gone. */
  | {
      readonly type: "trapSprung";
      readonly squad: SquadId;
      readonly hex: Hex;
      readonly damage: number;
      readonly absorbed: number;
      readonly health: number;
    }
  | { readonly type: "squadRouted"; readonly squad: SquadId }
  | { readonly type: "squadWaited"; readonly squad: SquadId }
  | { readonly type: "squadDefended"; readonly squad: SquadId }
  /** `squad` is the slowest one and pays for it. Comes before `battleEnded`. */
  | {
      readonly type: "sideRetreated";
      readonly side: Side;
      readonly squad: SquadId;
      readonly damage: number;
      readonly health: number;
    }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "turnStarted"; readonly squad: SquadId }
  | { readonly type: "battleEnded"; readonly winner: Side };
export type GameEvent = BattleEvent | WorldEvent;

/** Events of the world map say whose doing they are, those of a battle name the squad. */
export function isWorldEvent(event: GameEvent): event is WorldEvent {
  return "faction" in event;
}
export const battleEvents = (events: readonly GameEvent[]): BattleEvent[] =>
  events.filter((event) => !isWorldEvent(event));

const WORLD_COMMANDS: Readonly<Record<WorldCommand["type"], true>> = {
  moveHero: true,
  build: true,
  recruit: true,
  hireHero: true,
  handOver: true,
  dismiss: true,
  learn: true,
  evolve: true,
  choose: true,
  offerTreaty: true,
  answerOffer: true,
  breakTreaty: true,
  trade: true,
  payTribute: true,
  closeBattle: true,
  endDay: true,
};
export function isWorldCommand(command: Command): command is WorldCommand {
  return Object.hasOwn(WORLD_COMMANDS, command.type);
}

/** Reasons why a command is illegal. The interface has a text for each. */
export type RuleError =
  | "noBattle"
  | "battleOver"
  | "notActive"
  | "alreadyMoved"
  | "alreadyWaited"
  | "nobodyLeft"
  | "tooEarly"
  | "unreachable"
  | "noTarget"
  | "outOfRange"
  | "tooClose"
  | "noRoom"
  | "noAbility"
  | "reloading"
  | "noSpell"
  | "noOrder"
  | "noPower"
  | "noEffect"
  | "steady"
  | "occupied"
  // World map
  | "noWorld"
  | "gameOver"
  | "battleRuns"
  | "noHero"
  | "noMoves"
  | "noWay"
  | "unexplored"
  // Cities
  | "noCity"
  | "notOffered"
  | "alreadyBuilt"
  | "siteBusy"
  | "needsOther"
  | "noSlot"
  | "otherChosen"
  | "tooPoor"
  | "noHeroHere"
  | "heroInTheWay"
  | "soldOut"
  | "armyFull"
  | "noSquad"
  | "notReady"
  | "notInCity"
  | "nothingHere"
  // Diplomacy
  | "nobodyThere"
  | "haveTreaty"
  | "alreadyOffered"
  | "noOffer"
  | "noTreaty";

export type Result =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: RuleError };
