// What can be asked and answered on the world map (GAME_DESIGN §4).
import type { Amounts } from "../../story/types.ts";
import type { SquadId } from "../battle/state.ts";
import type { Hex } from "../hex.ts";
import type { FactionId } from "../state.ts";
import type { Strength } from "./scouts.ts";
import type { HeroId, OfferKind, TreatyKind } from "./state.ts";

export type WorldCommand =
  /**
   * `path` contains start and goal and may be longer than a day: the hero goes as far as the moves last, and stops
   * when someone comes into sight.
   */
  | { readonly type: "moveHero"; readonly hero: HeroId; readonly path: readonly Hex[] }
  /** `city` is its hex. */
  | { readonly type: "build"; readonly city: Hex; readonly building: string }
  /** The squad joins the hero in the city. */
  | { readonly type: "recruit"; readonly city: Hex; readonly unit: string }
  /** Another hero of the story enters the service of the faction. */
  | { readonly type: "hireHero"; readonly city: Hex; readonly hero: string }
  /** To an own hero on a neighbouring hex. */
  | { readonly type: "handOver"; readonly hero: HeroId; readonly squad: SquadId; readonly to: HeroId }
  /** Sends a squad away for good. */
  | { readonly type: "dismiss"; readonly hero: HeroId; readonly squad: SquadId }
  /** One of the skills the hero can choose from. */
  | { readonly type: "learn"; readonly hero: HeroId; readonly skill: string }
  /** The squad becomes `unit`. */
  | { readonly type: "evolve"; readonly hero: HeroId; readonly squad: SquadId; readonly unit: string }
  /** The hero stands on something to find and picks one of its choices. */
  | { readonly type: "choose"; readonly hero: HeroId; readonly choice: string }
  | { readonly type: "offerTreaty"; readonly to: FactionId; readonly kind: OfferKind }
  /** To an offer of `from`. Without an answer, the end of the turn refuses it. */
  | { readonly type: "answerOffer"; readonly from: FactionId; readonly accept: boolean }
  /** Holds until the end of the day. */
  | { readonly type: "breakTreaty"; readonly with: FactionId }
  /** Bought for money, or sold with an `amount` below 0. */
  | { readonly type: "trade"; readonly resource: string; readonly amount: number }
  /** Money for a better opinion. */
  | { readonly type: "payTribute"; readonly to: FactionId; readonly amount: number }
  /** Back to the world map, once the battle is decided. */
  | { readonly type: "closeBattle" }
  /** The turn of the faction is over. After the last one a new day begins. */
  | { readonly type: "endDay" };

/** `faction`: whose doing it is. Others hear of it only as far as `viewFor` and `eventsFor` allow. */
export type WorldEvent = { readonly faction: FactionId } & (
  | {
      readonly type: "heroMoved";
      readonly hero: HeroId;
      /** The hexes really walked, with start and end. */
      readonly path: readonly Hex[];
      /** What is left for today. */
      readonly moves: number;
      /** Whether the player has learned something by it: new ground, or someone who was not in sight. */
      readonly revealed: boolean;
    }
  /** Comes after the walk that ended or led there. */
  | { readonly type: "outpostTaken"; readonly outpost: string; readonly hex: Hex }
  /** `from`: whose it was. */
  | { readonly type: "cityTaken"; readonly from: FactionId; readonly hex: Hex }
  /** The hero stands before the hex they want to enter. */
  | { readonly type: "battleStarted"; readonly hero: HeroId; readonly against: FactionId; readonly hex: Hex }
  /** One for each side that somebody plays. `lost`: the units of the squads that are gone. */
  | {
      readonly type: "battleSettled";
      /** Null: only the militia has fought. */
      readonly hero: HeroId | null;
      readonly won: boolean;
      readonly lost: readonly string[];
      readonly reward: Amounts;
    }
  /** `level`: set if the hero has reached a new one. */
  | {
      readonly type: "experienceGained";
      readonly hero: HeroId;
      readonly unit: string;
      readonly amount: number;
      readonly level: number | null;
    }
  | { readonly type: "skillLearned"; readonly hero: HeroId; readonly unit: string; readonly skill: string }
  | { readonly type: "squadEvolved"; readonly hero: HeroId; readonly unit: string; readonly to: string }
  /** `days`: mornings until they are back in a city. Fewer for whoever has only fled. */
  | { readonly type: "heroRouted"; readonly hero: HeroId; readonly unit: string; readonly days: number }
  | { readonly type: "heroReturned"; readonly hero: HeroId; readonly unit: string }
  /** `revealed`: whether the player has seen new ground by it. */
  | { readonly type: "heroHired"; readonly hero: HeroId; readonly unit: string; readonly revealed: boolean }
  /** `to`: the hero of the story who leads the squad now. */
  | { readonly type: "squadHandedOver"; readonly hero: HeroId; readonly unit: string; readonly to: string }
  | { readonly type: "buildingBegun"; readonly building: string; readonly days: number }
  | { readonly type: "buildingFinished"; readonly building: string }
  | { readonly type: "squadRecruited"; readonly hero: HeroId; readonly unit: string }
  | { readonly type: "squadDismissed"; readonly hero: HeroId; readonly unit: string }
  | { readonly type: "dayStarted"; readonly day: number }
  | { readonly type: "treatyOffered"; readonly to: FactionId; readonly kind: OfferKind }
  | { readonly type: "offerRefused"; readonly from: FactionId; readonly kind: OfferKind }
  | { readonly type: "tributePaid"; readonly to: FactionId; readonly money: Amounts }
  /** What the purse has gained and lost by it. */
  | { readonly type: "traded"; readonly deal: Amounts }
  /** All that was theirs belongs to `to` now. Everyone hears of it. */
  | { readonly type: "surrendered"; readonly to: FactionId }
  /** Of these three everyone hears. `until`: the last day. */
  | {
      readonly type: "treatyMade";
      readonly with: FactionId;
      readonly kind: TreatyKind;
      readonly until: number | null;
    }
  | { readonly type: "treatyBroken"; readonly with: FactionId }
  | { readonly type: "treatyOver"; readonly with: FactionId }
  /** It is out of the game. Everyone hears of it. */
  | { readonly type: "factionFell" }
  /** The game is over. */
  | { readonly type: "gameWon" }
  /** By a rule module: in so many `days` they have won, unless somebody takes a place from them. Everyone hears. */
  | { readonly type: "ritualBegun"; readonly days: number }
  | { readonly type: "ritualBroken" }
  /** By a rule module: from this morning on, or no longer. */
  | { readonly type: "groundChanged"; readonly begins: boolean }
  /** By a rule module: there is something to find where nothing was before. */
  | { readonly type: "findsAppeared" }
  /** `revealed`: whether the player has seen new ground by it. */
  | {
      readonly type: "findUsed";
      readonly hero: HeroId;
      readonly find: string;
      readonly choice: string;
      readonly revealed: boolean;
    }
  /** The changed ground has cost the hero or their squads health. */
  | { readonly type: "groundHurt"; readonly hero: HeroId; readonly unit: string }
  /**
   * An army of `rival` that nobody sees yet is at most a few `days` from this city. `heading`: place in DIRECTIONS.
   * `strength`: against the strongest hero of the faction.
   */
  | {
      readonly type: "armyReported";
      readonly rival: FactionId;
      readonly city: Hex;
      readonly heading: number;
      readonly days: number;
      readonly strength: Strength;
    }
  /** What somebody hears of an event they did not see, never where it was. `from`: whose city it was. */
  | { readonly type: "rumour"; readonly of: "cityTaken"; readonly from: FactionId }
  | { readonly type: "rumour"; readonly of: "heroRouted" }
  /** What the day has brought, minus upkeep. */
  | { readonly type: "supplied"; readonly balance: Amounts }
  /** The purse was empty: the squads that need this have lost health. */
  | { readonly type: "supplyMissing"; readonly resource: string }
);
