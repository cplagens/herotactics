// The city: what can be built, who can be hired, and the squads of the hero. A dialog over the map, so that Escape and
// the back key of a phone close it.
import type { RuleError } from "../../core/commands.ts";
import { type Rules, unitDef } from "../../core/rules.ts";
import type { FactionId } from "../../core/state.ts";
import {
  buildRefusal,
  freeSlots,
  guestOf,
  MAX_SQUADS,
  offersOf,
  plansFor,
  recruitRefusal,
} from "../../core/world/city.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import type { City, Hero, WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { BuildingDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { skillTexts } from "../battle/squadText.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { purseItems } from "./purse.ts";
import { amountsText } from "./worldEventText.ts";
import type { UnitPicture } from "./worldInfo.ts";

export type CityScreen = {
  readonly element: HTMLDialogElement;
  /** Null closes it. */
  readonly show: (world: WorldState, faction: FactionId, city: City | null) => void;
};

const BRANCHES: readonly BuildingDef["branch"][] = ["military", "economy", "lore"];

export function cityScreen(
  story: StoryPack,
  picture: UnitPicture,
  onCommand: (command: WorldCommand) => void,
  onClose: () => void,
): CityScreen {
  const element = el("dialog", { class: "city-screen", on: { close: onClose } });
  /** Asked once more before it is sent away, because nobody brings it back. */
  let leaving: string | null = null;

  const card = (title: string, facts: readonly string[], action: Node | string, image?: Node | null) =>
    el(
      "li",
      { class: "city-card" },
      image ?? "",
      el(
        "div",
        { class: "city-text" },
        el("strong", {}, title),
        ...facts.filter(Boolean).map((fact) => el("span", { class: "muted" }, fact)),
      ),
      action,
    );

  /** A button, or why there is none. */
  const offer = (text: string, name: string, refusal: RuleError | null, command: WorldCommand) => {
    if (refusal) return el("span", { class: "city-refusal" }, t(`reason.${refusal}`));
    const element = button(text, () => onCommand(command), "primary");
    element.setAttribute("aria-label", `${text}: ${name}`);
    return element;
  };

  const plan = (world: WorldState, city: City, building: BuildingDef) => {
    const { id, cost, days, needs } = building;
    const name = storyText(story.texts, `building.${id}`);
    const built = city.buildings.includes(id);
    const site = city.site?.building === id ? city.site : null;
    const missing =
      needs && !city.buildings.includes(needs) ? storyText(story.texts, `building.${needs}`) : "";
    const price = t("city.price", { cost: amountsText(story, cost), days });
    const action = built
      ? el("span", { class: "city-refusal" }, t("city.built"))
      : site
        ? el("span", { class: "city-refusal" }, t("city.site", { days: site.days }))
        : offer(t("city.build"), name, buildRefusal(story, world, city, id), {
            type: "build",
            city: city.hex,
            building: id,
          });
    const facts = [
      ...effectsOf(story, building),
      ...(built || site ? [] : [price]),
      ...(missing ? [t("city.needs", { building: missing })] : []),
    ];
    return card(name, facts, action);
  };

  const recruit = (world: WorldState, city: City, unit: string) => {
    const { cost = {}, upkeep = {}, health, attack, armour } = unitDef(story, unit);
    const name = unitName(story, unit);
    const facts = [
      [
        t("squad.health", { health, most: health }),
        t("squad.attack", { attack }),
        t("squad.armour", { armour }),
      ].join(" · "),
      ...skillTexts(story, unit),
      t("city.unitPrice", { cost: amountsText(story, cost), upkeep: amountsText(story, upkeep) }),
    ];
    const command: WorldCommand = { type: "recruit", city: city.hex, unit };
    const refusal = recruitRefusal(story, world, city, unit);
    return card(name, facts, offer(t("city.recruit"), name, refusal, command), picture(unit, city.faction));
  };

  const squads = (hero: Hero, redraw: () => void) =>
    hero.squads.map(({ id, unit, health }) => {
      const name = unitName(story, unit);
      const sure = leaving === id;
      const leave = button(
        t(sure ? "city.dismissSure" : "city.dismiss"),
        () => {
          leaving = sure ? null : id;
          if (sure) onCommand({ type: "dismiss", hero: hero.id, squad: id });
          else redraw();
        },
        "quiet",
      );
      leave.setAttribute("aria-label", `${leave.textContent}: ${name}`);
      const { health: most, upkeep = {} } = unitDef(story, unit);
      const facts = [
        t("squad.health", { health, most }),
        t("city.upkeep", { upkeep: amountsText(story, upkeep) }),
      ];
      return card(name, facts, leave, picture(unit, hero.faction));
    });

  const group = (title: string, cards: readonly Node[], note = "") =>
    el(
      "section",
      {},
      el("h2", {}, title),
      ...(note ? [el("p", { class: "muted" }, note)] : []),
      el("ul", { class: "city-cards" }, ...cards),
    );

  const show: CityScreen["show"] = (world, faction, city) => {
    if (!city) {
      leaving = null;
      if (element.open) element.close();
      return;
    }
    const redraw = () => show(world, faction, city);
    const plans = plansFor(story, city);
    const hero = guestOf(world, city) ?? world.heroes.find((one) => one.faction === faction);
    // The page is built anew: whoever reads further down stays there
    const at = element.scrollTop;
    const focused = document.activeElement?.getAttribute("aria-label");
    element.replaceChildren(
      el(
        "header",
        { class: "setup-header city-header" },
        button(t("battle.back"), () => element.close()),
        el("h1", {}, t("city.title", { faction: storyText(story.texts, `faction.${city.faction}`) })),
        el("ul", { class: "purse" }, ...purseItems(story, world, faction)),
      ),
      group(
        t("city.recruits"),
        offersOf(story, city).map((unit) => recruit(world, city, unit)),
        t("city.recruitsNote"),
      ),
      ...BRANCHES.map((branch) =>
        group(
          t(`city.branch.${branch}`),
          plans
            .filter((building) => building.branch === branch)
            .map((building) => plan(world, city, building)),
          branch === BRANCHES[0] ? t("city.slots", { free: freeSlots(city), slots: city.slots }) : "",
        ),
      ),
      ...(hero
        ? [
            group(
              t("city.army", {
                hero: unitName(story, hero.unit),
                count: hero.squads.length,
                most: MAX_SQUADS,
              }),
              squads(hero, redraw),
            ),
          ]
        : []),
    );
    if (!element.open) element.showModal();
    const again = [...element.querySelectorAll("button")].find(
      (one) => focused && one.getAttribute("aria-label") === focused,
    );
    again?.focus({ preventScroll: true });
    element.scrollTop = at;
  };
  return { element, show };
}

/** What a building is good for, one line for each effect. */
export function effectsOf(
  story: Rules & Pick<StoryPack, "texts">,
  { income, recruits = [], heal, sight, march }: BuildingDef,
): string[] {
  return [
    ...(recruits.length > 0
      ? [t("building.recruits", { units: recruits.map((unit) => unitName(story, unit)).join(", ") })]
      : []),
    ...(income ? [t("world.income", { income: amountsText(story, income, true) })] : []),
    ...(heal ? [t("building.heal", { heal })] : []),
    ...(sight ? [t("building.sight", { sight })] : []),
    ...(march ? [t("building.march", { march })] : []),
  ];
}
