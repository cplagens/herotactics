// Events of the world map as lines of the log. Null: seen on the map, not worth a line.
import type { FactionId } from "../../core/state.ts";
import type { WorldEvent } from "../../core/world/commands.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { Amounts, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";

/** In the order of DIRECTIONS in core/hex.ts, as the map lies before it is turned. */
const HEADINGS = ["east", "northeast", "northwest", "west", "southwest", "southeast"] as const;

export function worldEventText(
  story: Pick<StoryPack, "texts" | "heroes">,
  event: WorldEvent,
  viewer: FactionId,
): string | null {
  const { texts } = story;
  if (event.faction !== viewer) return othersText(story, event, viewer);
  switch (event.type) {
    case "heroMoved":
      return null;
    case "outpostTaken":
      return t("worldEvent.outpostTaken", { outpost: storyText(texts, `outpost.${event.outpost}`) });
    case "cityTaken":
      return t("worldEvent.cityTaken", { faction: storyText(texts, `faction.${event.from}`) });
    case "battleStarted":
      return t("worldEvent.battleStarted", { faction: storyText(texts, `faction.${event.against}`) });
    case "battleSettled": {
      const { won, lost, reward } = event;
      const units = lost.map((unit) => unitName(story, unit)).join(", ");
      const found = amountsText(story, reward);
      return [
        t(won ? "worldEvent.battleWon" : "worldEvent.battleLost"),
        ...(units ? [t("worldEvent.lost", { units })] : []),
        ...(found ? [t("worldEvent.reward", { reward: found })] : []),
      ].join(" ");
    }
    case "experienceGained": {
      const { unit, amount, level } = event;
      const hero = unitName(story, unit);
      const gained = t("worldEvent.experience", { amount });
      return level === null ? gained : `${gained}. ${t("worldEvent.level", { hero, level })}`;
    }
    case "skillLearned":
      return t("worldEvent.skillLearned", {
        hero: unitName(story, event.unit),
        skill: storyText(texts, `skill.${event.skill}`),
      });
    case "squadEvolved":
      return t("worldEvent.squadEvolved", {
        unit: unitName(story, event.unit),
        to: unitName(story, event.to),
      });
    case "heroRouted":
      return t("worldEvent.heroRouted", { hero: unitName(story, event.unit), days: event.days });
    case "heroReturned":
      return t("worldEvent.heroReturned", { hero: unitName(story, event.unit) });
    case "buildingBegun":
      return t("worldEvent.buildingBegun", {
        building: storyText(texts, `building.${event.building}`),
        days: event.days,
      });
    case "buildingFinished":
      return t("worldEvent.buildingFinished", { building: storyText(texts, `building.${event.building}`) });
    case "squadRecruited":
      return t("worldEvent.squadRecruited", { unit: unitName(story, event.unit) });
    case "heroHired":
      return t("worldEvent.heroHired", { hero: unitName(story, event.unit) });
    case "squadHandedOver":
      return t("worldEvent.squadHandedOver", {
        unit: unitName(story, event.unit),
        hero: unitName(story, event.to),
      });
    case "squadDismissed":
      return t("worldEvent.squadDismissed", { unit: unitName(story, event.unit) });
    case "treatyOffered":
      return t("worldEvent.offered", { faction: storyText(texts, `faction.${event.to}`) });
    case "tributePaid":
      return t("worldEvent.tribute", {
        money: amountsText(story, event.money),
        faction: storyText(texts, `faction.${event.to}`),
      });
    case "traded":
      return t("worldEvent.traded", { deal: amountsText(story, event.deal, true) });
    case "offerRefused":
      return null;
    case "treatyMade":
      return treatyMade(texts, event, event.with);
    case "surrendered":
      return t("worldEvent.gaveUp", { faction: storyText(texts, `faction.${event.to}`) });
    case "treatyBroken":
      return t("worldEvent.treatyBroken", { faction: storyText(texts, `faction.${event.with}`) });
    case "treatyOver":
      return t("worldEvent.treatyOver", { faction: storyText(texts, `faction.${event.with}`) });
    case "ritualBegun":
      return t("worldEvent.ritualOwn", { name: storyText(texts, "module.ritual"), days: event.days });
    case "ritualBroken":
      return t("worldEvent.ritualLost", { name: storyText(texts, "module.ritual") });
    case "factionFell":
    case "gameWon":
    case "rumour":
      return null;
    case "armyReported":
      return t("worldEvent.armyReported", {
        faction: storyText(texts, `faction.${event.rival}`),
        heading: t(`heading.${HEADINGS[event.heading] ?? "east"}`),
        days: event.days,
        strength: t(`strength.${event.strength}`),
      });
    case "dayStarted":
      return t("world.day", { day: event.day });
    case "groundChanged":
      return storyText(texts, `module.terrainCycle.${event.begins ? "begins" : "ends"}`);
    case "findsAppeared":
      return storyText(texts, "module.neutralSpawns.appear");
    case "findUsed":
      return t("worldEvent.findUsed", {
        find: storyText(texts, `find.${event.find}`),
        choice: storyText(texts, `find.${event.find}.${event.choice}`),
      });
    case "groundHurt":
      return t("worldEvent.groundHurt", { hero: unitName(story, event.unit) });
    case "supplied":
      return amountsText({ texts }, event.balance, true);
    case "supplyMissing":
      return t("worldEvent.supplyMissing", { resource: storyText(texts, `resource.${event.resource}`) });
  }
}

const treatyMade = (
  texts: StoryPack["texts"],
  { kind, until }: Extract<WorldEvent, { readonly type: "treatyMade" }>,
  other: FactionId,
): string => {
  const faction = storyText(texts, `faction.${other}`);
  return kind === "peace"
    ? t("worldEvent.peace", { faction })
    : t("worldEvent.truce", { faction, day: until ?? 0 });
};

/** What others do in sight of the player. */
function othersText(
  { texts }: Pick<StoryPack, "texts">,
  event: WorldEvent,
  viewer: FactionId,
): string | null {
  const faction = storyText(texts, `faction.${event.faction}`);
  switch (event.type) {
    case "outpostTaken":
      return t("worldEvent.outpostLost", { faction, outpost: storyText(texts, `outpost.${event.outpost}`) });
    case "treatyOffered":
      return t(event.kind === "surrender" ? "worldEvent.wantsToSurrender" : "worldEvent.asks", { faction });
    case "surrendered":
      if (event.to === viewer) return t("worldEvent.surrendered", { faction });
      return t("worldEvent.othersSurrender", { faction, to: storyText(texts, `faction.${event.to}`) });
    case "tributePaid":
      return t("worldEvent.tributeFrom", { faction, money: amountsText({ texts }, event.money) });
    case "offerRefused":
      return t("worldEvent.refused", { faction });
    case "treatyMade":
      if (event.with === viewer) return treatyMade(texts, event, event.faction);
      return t("worldEvent.othersTreaty", { faction, with: storyText(texts, `faction.${event.with}`) });
    case "treatyBroken":
      if (event.with === viewer) return t("worldEvent.betrayed", { faction });
      return t("worldEvent.othersBroken", { faction, with: storyText(texts, `faction.${event.with}`) });
    case "ritualBegun":
      return t("worldEvent.ritualBegun", {
        faction,
        name: storyText(texts, "module.ritual"),
        days: event.days,
      });
    case "ritualBroken":
      return t("worldEvent.ritualBroken", { faction, name: storyText(texts, "module.ritual") });
    case "rumour":
      return event.of === "cityTaken"
        ? t("worldEvent.rumourCity", { faction, from: storyText(texts, `faction.${event.from}`) })
        : t("worldEvent.rumourRouted", { faction });
    case "factionFell":
      return t("worldEvent.factionFell", { faction });
    case "cityTaken":
      return event.from === viewer
        ? t("worldEvent.cityLost", { faction })
        : t("worldEvent.othersCity", { faction, from: storyText(texts, `faction.${event.from}`) });
    case "battleStarted":
      if (event.against === viewer) return t("worldEvent.attacked", { faction });
      return t("worldEvent.othersFight", { faction, against: storyText(texts, `faction.${event.against}`) });
    default:
      return null;
  }
}

/** "+30 Gold, −2 Water". Without `signed` a price: "30 Gold". Leaves out what is 0. */
export function amountsText({ texts }: Pick<StoryPack, "texts">, amounts: Amounts, signed = false): string {
  return Object.entries(amounts)
    .filter(([, amount]) => amount !== 0)
    .map(
      ([resource, amount]) =>
        `${signed ? signedText(amount) : amount} ${storyText(texts, `resource.${resource}`)}`,
    )
    .join(", ");
}

export const signedText = (amount: number): string =>
  amount < 0 ? `−${0 - amount}` : amount > 0 ? `+${amount}` : "±0";
