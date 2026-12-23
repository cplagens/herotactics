// The city: what can be built, who can be hired, and the squads of the hero. A dialog over the map, so that Escape and
// the back key of a phone close it.
import { type Rules, unitDef } from "../../core/rules.ts";
import type { FactionId } from "../../core/state.ts";
import {
  buildingsOf,
  buildRefusal,
  freeSlots,
  guestOf,
  MAX_SQUADS,
  offersOf,
  plansFor,
  recruitRefusal,
  watchOf,
} from "../../core/world/city.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { candidatesFor, hireRefusal } from "../../core/world/heroes.ts";
import type { City, Hero, WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { BuildingDef, HeroDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { skillTexts } from "../battle/squadText.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { card, dialogHeader, fillDialog, group, note, type OnCommand, offer } from "./dialog.ts";
import { evolveOffers, progressFacts } from "./progress.ts";
import { purseItems } from "./purse.ts";
import { tradeCards } from "./tradeCards.ts";
import { amountsText } from "./worldEventText.ts";
import type { UnitPicture } from "./worldInfo.ts";

export type CityScreen = {
  readonly element: HTMLDialogElement;
  /** Null closes it. */
  readonly show: (world: WorldState, faction: FactionId, city: City | null, others: boolean) => void;
};

const BRANCHES: readonly BuildingDef["branch"][] = ["military", "economy", "lore"];

export function cityScreen(
  story: StoryPack,
  picture: UnitPicture,
  onCommand: OnCommand,
  onClose: () => void,
  /** To the next city, if there are others. */
  onNext: () => void,
): CityScreen {
  const element = el("dialog", { class: "city-screen", on: { close: onClose } });
  /** Asked once more before it is sent away, because nobody brings it back. */
  let leaving: string | null = null;

  const plan = (world: WorldState, city: City, building: BuildingDef) => {
    // What it extends stands in its effects already
    const { id, cost, days, needs } = building;
    const name = storyText(story.texts, `building.${id}`);
    const built = city.buildings.includes(id);
    const site = city.site?.building === id ? city.site : null;
    const missing =
      needs && !city.buildings.includes(needs) ? storyText(story.texts, `building.${needs}`) : "";
    const price = t("city.price", { cost: amountsText(story, cost), days });
    const command: WorldCommand = { type: "build", city: city.hex, building: id };
    const refusal = buildRefusal(story, world, city, id);
    const action = built
      ? note(t("city.built"))
      : site
        ? note(t("city.site", { days: site.days }))
        : offer(t("city.build"), name, refusal, command, onCommand);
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
    return card(
      name,
      facts,
      offer(t("city.recruit"), name, refusal, command, onCommand),
      picture(unit, city.faction),
    );
  };

  const candidate = (world: WorldState, city: City, { id, cost = {}, march, sight }: HeroDef) => {
    const { health, attack, armour } = unitDef(story, id);
    const name = unitName(story, id);
    const facts = [
      [
        t("squad.health", { health, most: health }),
        t("squad.attack", { attack }),
        t("squad.armour", { armour }),
      ].join(" · "),
      t("city.heroMarch", { march, sight }),
      ...skillTexts(story, id),
      t("city.heroPrice", { cost: amountsText(story, cost) }),
    ];
    const command: WorldCommand = { type: "hireHero", city: city.hex, hero: id };
    const refusal = hireRefusal(story, world, city, id);
    const action = offer(t("city.recruit"), name, refusal, command, onCommand);
    return card(name, facts, action, picture(id, city.faction));
  };

  const squads = (world: WorldState, hero: Hero, redraw: () => void) =>
    hero.squads.map((squad) => {
      const { id, unit, health } = squad;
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
        ...progressFacts(story, squad),
      ];
      const actions = el(
        "div",
        { class: "city-actions" },
        ...evolveOffers(story, world, hero, squad, onCommand),
        leave,
      );
      return card(name, facts, actions, picture(unit, hero.faction));
    });

  const show: CityScreen["show"] = (world, faction, city, others) => {
    if (!city) {
      leaving = null;
      if (element.open) element.close();
      return;
    }
    const redraw = () => show(world, faction, city, others);
    // Those of whoever had the city before stand and work, but nobody can build more of them
    const strange = buildingsOf(story, city).filter((building) => building.faction !== city.faction);
    const plans = [...strange, ...plansFor(story, city)];
    const candidates = candidatesFor(story, world, city);
    const hero = guestOf(world, city) ?? world.heroes.find((one) => one.faction === faction);
    fillDialog(
      element,
      dialogHeader(
        element,
        t("city.title", { faction: storyText(story.texts, `faction.${city.faction}`) }),
        el("ul", { class: "purse" }, ...purseItems(story, world, faction)),
        ...(others ? [button(t("city.next"), onNext)] : []),
      ),
      group(
        t("city.recruits"),
        offersOf(story, city).map((unit) => recruit(world, city, unit)),
        t("city.recruitsNote"),
      ),
      ...(candidates.length > 0
        ? [
            group(
              t("city.heroes"),
              candidates.map((one) => candidate(world, city, one)),
              t("city.heroesNote"),
            ),
          ]
        : []),
      ...BRANCHES.map((branch) =>
        group(
          t(`city.branch.${branch}`),
          plans
            .filter((building) => building.branch === branch)
            .map((building) => plan(world, city, building)),
          branch === BRANCHES[0] ? t("city.slots", { free: freeSlots(story, city), slots: city.slots }) : "",
        ),
      ),
      tradeCards(story, world, faction, onCommand),
      ...(hero
        ? [
            group(
              t("city.army", {
                hero: unitName(story, hero.unit),
                count: hero.squads.length,
                most: MAX_SQUADS,
              }),
              squads(world, hero, redraw),
            ),
          ]
        : []),
    );
  };
  return { element, show };
}

/** What a building is good for, one line for each effect. */
export function effectsOf(story: Rules & Pick<StoryPack, "texts">, plan: BuildingDef): string[] {
  const { income, recruits = [], heal, sight, march, extends: base } = plan;
  const watch = watchOf(plan);
  return [
    ...(base ? [t("building.extends", { building: storyText(story.texts, `building.${base}`) })] : []),
    ...(recruits.length > 0
      ? [t("building.recruits", { units: recruits.map((unit) => unitName(story, unit)).join(", ") })]
      : []),
    ...(watch ? [t("building.militia", { unit: unitName(story, watch) })] : []),
    ...(income ? [t("world.income", { income: amountsText(story, income, true) })] : []),
    ...(heal ? [t("building.heal", { heal })] : []),
    ...(sight ? [t("building.sight", { sight })] : []),
    ...(march ? [t("building.march", { march })] : []),
  ];
}
