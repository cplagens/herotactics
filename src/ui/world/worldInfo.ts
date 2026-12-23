// What the panel beside the world map says: about the hero, or about the hex the player asks about.
import type { RuleError } from "../../core/commands.ts";
import type { Hex } from "../../core/hex.ts";
import { placesHeld, ritualLeft, ritualOf } from "../../core/modules/ritual.ts";
import { cycleOf, phaseOn } from "../../core/modules/terrainCycle.ts";
import { unitDef } from "../../core/rules.ts";
import type { FactionId } from "../../core/state.ts";
import { careFor, REST } from "../../core/world/city.ts";
import { garrisonOf } from "../../core/world/garrison.ts";
import { armyOf, mightOf } from "../../core/world/might.ts";
import { marchOf } from "../../core/world/move.ts";
import {
  type Away,
  cityOn,
  type Find,
  fieldAt,
  findOn,
  type Guard,
  guardOn,
  type Hero,
  heroOn,
  outpostOn,
  type WorldState,
} from "../../core/world/state.ts";
import { EXILE, hasCity } from "../../core/world/victory.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { el } from "../el.ts";
import { describeField } from "../fieldPanel.ts";
import { MORE } from "../hudCard.ts";
import { heroWarning, hexCalendar } from "./calendar.ts";
import { amountsText } from "./worldEventText.ts";

/** A picture of a unit in the colours of a faction, null if there is none. */
export type UnitPicture = (unit: string, faction: FactionId) => HTMLCanvasElement | null;

export type WorldInfo =
  /** `known`: the player knows how to move, so it is only said in the unfolded card. */
  | { readonly kind: "hero"; readonly hero: Hero; readonly known: boolean }
  | {
      readonly kind: "hex";
      readonly hex: Hex;
      /** Days until the hero is there, 0 = today. */
      readonly days: number | null;
      readonly refusal: RuleError | null;
      /** How the hero is sent there from here, null if they cannot go. */
      readonly by: "tap" | "drop" | null;
    }
  /** The hero was routed and is not back yet. */
  | { readonly kind: "away"; readonly away: Away }
  | { readonly kind: "waiting" }
  | { readonly kind: "over" };

export const factionName = (story: Pick<StoryPack, "texts">, faction: FactionId): string =>
  storyText(story.texts, `faction.${faction}`);

export function worldInfo(
  story: StoryPack,
  world: WorldState,
  info: WorldInfo,
  picture: UnitPicture,
  viewer: FactionId,
): Node[] {
  // Today included
  const leftFor = (faction: FactionId) => Math.min(EXILE, EXILE + 1 - (world.exile[faction] ?? 0));
  const left = leftFor(viewer);
  const homeless = !hasCity(world, viewer) && world.factions.includes(viewer) && left > 0;
  const warning = homeless ? [el("p", {}, el("strong", {}, t("world.homeless", { days: left })))] : [];
  const rivals = world.factions
    .filter((faction) => faction !== viewer && (world.exile[faction] ?? 0) > 0)
    .map((faction) =>
      el("p", {}, t("world.rivalHomeless", { faction: factionName(story, faction), days: leftFor(faction) })),
    );
  const rituals = world.factions.flatMap((faction) => {
    const days = ritualLeft(story, world, faction);
    if (days === null) return [];
    const name = storyText(story.texts, "module.ritual");
    const text =
      faction === viewer
        ? t("world.ritualOwn", { name, days })
        : t("world.ritual", { name, days, faction: factionName(story, faction) });
    return [el("p", {}, el("strong", {}, text))];
  });
  return [...warning, ...rituals, ...rivals, ...infoOf(story, world, info, picture, viewer)];
}

function infoOf(
  story: StoryPack,
  world: WorldState,
  info: WorldInfo,
  picture: UnitPicture,
  viewer: FactionId,
): Node[] {
  switch (info.kind) {
    case "hero":
      return [
        ...heroInfo(story, world, info.hero, picture),
        ...world.away
          .filter(({ hero }) => hero.faction === viewer)
          .map(({ hero, days }) => el("p", {}, t("world.away", { hero: unitName(story, hero.unit), days }))),
        el("p", { class: info.known ? `muted ${MORE}` : "muted" }, t("world.hint")),
      ];
    case "hex":
      return hexInfo(story, world, info, picture, viewer);
    case "away": {
      const { hero, days } = info.away;
      return [
        el("h2", {}, unitName(story, hero.unit)),
        el("p", {}, t("world.away", { hero: unitName(story, hero.unit), days })),
      ];
    }
    case "waiting":
      return [el("p", {}, t("world.waiting"))];
    case "over":
      return [el("p", {}, t("end.over"))];
  }
}

export function heroInfo(story: StoryPack, world: WorldState, hero: Hero, picture: UnitPicture): Node[] {
  const warning = heroWarning(story, world, hero);
  return [
    el("h2", {}, unitName(story, hero.unit)),
    ...(warning ? [el("p", {}, el("strong", {}, warning))] : []),
    el("p", {}, t("world.moves", { moves: hero.moves, most: marchOf(story, world, hero) })),
    armyList(story, hero.faction, [hero, ...hero.squads], picture),
    ...careInfo(story, world, hero),
  ];
}

/** How wounds heal, as long as someone has any. */
function careInfo(story: StoryPack, world: WorldState, hero: Hero): Node[] {
  const hurt = [hero, ...hero.squads].some(({ unit, health }) => health < unitDef(story, unit).health);
  if (!hurt) return [];
  const home = cityOn(world, hero.hex)?.faction === hero.faction;
  const text = home
    ? t("world.care", { care: careFor(story, world, hero) })
    : t("world.careHome", { care: REST });
  return [el("p", {}, text)];
}

export function armyList(
  story: StoryPack,
  faction: FactionId,
  squads: readonly { readonly unit: string; readonly health: number }[],
  picture: UnitPicture,
): HTMLElement {
  return el(
    "ul",
    { class: "army" },
    ...squads.map(({ unit, health }) =>
      el(
        "li",
        {},
        picture(unit, faction) ?? "",
        el("span", { class: "army-name" }, unitName(story, unit)),
        el("strong", {}, t("world.health", { health, most: unitDef(story, unit).health })),
      ),
    ),
  );
}

function hexInfo(
  story: StoryPack,
  world: WorldState,
  { hex, days, refusal, by }: Extract<WorldInfo, { kind: "hex" }>,
  picture: UnitPicture,
  viewer: FactionId,
): Node[] {
  const field = fieldAt(story, world, hex);
  if (!field) return [];
  const { name, facts } = describeField(story, field);
  const place = placeInfo(story, world, hex, viewer);
  const guard = guardOn(world, hex);
  const rival = heroOn(world, hex);
  return [
    ...(guard ? guardInfo(story, guard, strongestOf(story, world, viewer), picture) : []),
    ...(rival ? rivalInfo(story, rival, picture) : []),
    ...(place ? [el("h2", {}, place.name), el("p", {}, place.text)] : []),
    ...(place?.more ? [el("p", { class: MORE }, place.more)] : []),
    ...(place ? [el("p", { class: MORE }, name)] : [el("h2", {}, name)]),
    el("ul", { class: `facts ${MORE}` }, ...facts.map((fact) => el("li", {}, fact))),
    ...hexCalendar(story, world, hex).map((text) => el("p", {}, text)),
    ...(days === null ? [] : [el("p", {}, days === 0 ? t("world.today") : t("world.days", { days }))]),
    ...(refusal ? [el("p", { class: "muted" }, t(`reason.${refusal}`))] : []),
    ...(by ? [el("p", { class: "muted" }, t(`world.by.${by}`))] : []),
  ];
}

/** Whoever would attack: garrisons that keep up are measured by them. */
const strongestOf = (story: StoryPack, world: WorldState, faction: FactionId): Hero | null =>
  world.heroes
    .filter((hero) => hero.faction === faction)
    .reduce<Hero | null>(
      (best, hero) => (best && mightOf(story, armyOf(best)) >= mightOf(story, armyOf(hero)) ? best : hero),
      null,
    );

function guardInfo(story: StoryPack, guard: Guard, attacker: Hero | null, picture: UnitPicture): Node[] {
  const { faction, reward, match } = guard;
  const squads = attacker ? garrisonOf(story, guard, attacker) : guard.squads;
  const found = amountsText(story, reward);
  return [
    el("h2", {}, t("world.guards", { faction: factionName(story, faction) })),
    armyList(story, faction, squads, picture),
    ...(match > 0 ? [el("p", {}, t("world.garrison"))] : []),
    ...(found ? [el("p", {}, t("world.reward", { reward: found }))] : []),
    el("p", { class: `muted ${MORE}` }, t("world.guardsHint")),
  ];
}

function rivalInfo(story: StoryPack, { faction, unit, squads, ...hero }: Hero, picture: UnitPicture): Node[] {
  return [
    el("h2", {}, t("world.rival", { hero: unitName(story, unit), faction: factionName(story, faction) })),
    armyList(story, faction, [{ unit, health: hero.health }, ...squads], picture),
  ];
}

function findInfo(story: StoryPack, world: WorldState, { find, passing }: Find) {
  const cycle = passing && cycleOf(story);
  const name = storyText(story.texts, "module.terrainCycle");
  return {
    name: storyText(story.texts, `find.${find}`),
    text: storyText(story.texts, `find.${find}.text`),
    ...(cycle ? { more: t("world.passing", { days: phaseOn(cycle, world.day).days, name }) } : {}),
  };
}

function placeInfo(
  story: StoryPack,
  world: WorldState,
  hex: Hex,
  viewer: FactionId,
): { readonly name: string; readonly text: string; readonly more?: string } | null {
  const city = cityOn(world, hex);
  if (city) {
    const free = !world.factions.includes(city.faction) && guardOn(world, hex);
    return {
      name: t("world.city"),
      text: free ? t("world.freeCity") : factionName(story, city.faction),
      more: t("world.cityHint"),
    };
  }
  const find = findOn(world, hex);
  if (find) return findInfo(story, world, find);
  const outpost = outpostOn(world, hex);
  if (!outpost) return null;
  const { owner } = outpost;
  const def = story.outposts.find(({ id }) => id === outpost.outpost);
  const ritual = ritualOf(story);
  const sacred = ritual?.outposts.includes(outpost.outpost)
    ? t("world.ritualPlace", {
        name: storyText(story.texts, "module.ritual"),
        hold: ritual.hold,
        days: ritual.days,
        own: placesHeld(ritual, world, viewer),
      })
    : "";
  const income = t("world.income", { income: amountsText(story, def?.income ?? {}, true) });
  return {
    name: storyText(story.texts, `outpost.${outpost.outpost}`),
    text: owner ? t("world.owner", { faction: factionName(story, owner) }) : t("world.noOwner"),
    more: [income, sacred].filter(Boolean).join(" "),
  };
}
