// Page of the camp: everybody in the army at a glance, and behind each a page of their own: what they can do, what they
// carry, and the tree of everything they can become.
import { costOf, formerOf, type LadderSquad, type LadderState, risesOf } from "../../core/ladder.ts";
import { armedUnit, canCarry, gearOf } from "../../core/ladderGear.ts";
import { canImprove } from "../../core/ladderOffers.ts";
import { unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import type { OnGear } from "./gearCards.ts";
import { itemName, itemTexts } from "./gearCards.ts";
import {
  calledText,
  gains,
  leaving,
  priced,
  squadFacts,
  talentText,
  training,
  unitCard,
} from "./unitCards.ts";

export type OnSquad = {
  /** Null: back to everybody. */
  readonly onSquad: (id: string | null) => void;
  readonly onRise: (id: string, unit: string) => void;
  readonly onTrain: (id: string) => void;
  readonly onDismiss: (id: string) => void;
  readonly onGive: OnGear["onGive"];
};

/** From the first rank to what it is now. */
function pathOf(story: StoryPack, unit: string): readonly string[] {
  const former = formerOf(story, unit);
  return former === undefined ? [unit] : [...pathOf(story, former), unit];
}

export function armyList(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  picture: UnitPicture,
  { onSquad }: Pick<OnSquad, "onSquad">,
): HTMLElement {
  const cards = state.squads.map((squad) => {
    const { id, unit } = squad;
    const called = calledText(story, def, state, squad);
    const item = gearOf(state, id);
    const ready = canImprove(story, def, state, squad);
    const [progress = ""] = squadFacts(story, def, squad);
    const card = button("", () => onSquad(id), "squad-entry");
    card.setAttribute("aria-label", `${called}, ${progress}`);
    card.append(
      ...[picture(unit, state.faction)].flatMap((canvas) => canvas ?? []),
      el(
        "span",
        { class: "city-text" },
        el("strong", {}, called),
        el("span", { class: ready ? "squad-ready" : "muted" }, progress),
        ...(item ? [el("span", { class: "muted" }, itemName(story, item))] : []),
      ),
    );
    return card;
  });
  return el(
    "section",
    {},
    el("h2", {}, t("ladder.army", { count: state.squads.length, limit: def.limit })),
    el("p", { class: "muted" }, t("army.info")),
    el("div", { class: "squad-entries" }, ...cards),
  );
}

export function squadPage(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  squad: LadderSquad,
  picture: UnitPicture,
  on: OnSquad,
): HTMLElement[] {
  const called = calledText(story, def, state, squad);
  const at = state.squads.indexOf(squad);
  const beside = (step: number) =>
    state.squads[(at + step + state.squads.length) % state.squads.length] ?? squad;
  const others =
    state.squads.length > 1
      ? [
          button(t("army.before"), () => on.onSquad(beside(-1).id)),
          button(t("army.next"), () => on.onSquad(beside(1).id)),
        ]
      : [];
  return [
    el(
      "nav",
      { class: "camp-ways" },
      button(t("army.all"), () => on.onSquad(null)),
      ...others,
    ),
    unitCard(story, armedUnit(state, squad), state.faction, picture, {
      title: called,
      more: squadFacts(story, def, squad).map((text) => el("span", {}, text)),
      below: training(story, def, state, squad, on.onTrain),
    }),
    tree(story, state, squad, called, on.onRise),
    ...carries(story, def, state, squad, called, on.onGive),
    ...leaving(story, def, state, squad, called, on.onDismiss),
  ];
}

/** What it has become, what it can be next, and what would come after that. */
function tree(
  story: StoryPack,
  state: LadderState,
  squad: LadderSquad,
  called: string,
  onRise: OnSquad["onRise"],
): HTMLElement {
  const open = risesOf(story, squad);
  const { evolves } = unitDef(story, squad.unit);
  const [, ...taken] = pathOf(story, squad.unit);
  const has = taken.map((unit, index) =>
    el(
      "li",
      {},
      el("span", { class: "muted" }, t("army.rank", { rank: index + 2 })),
      el("strong", {}, `${talentText(story, unit)} ✓`),
      el(
        "span",
        { class: "muted" },
        gains(story, formerOf(story, unit) ?? unit, unit)
          .filter(Boolean)
          .join(" · "),
      ),
    ),
  );
  const next = (evolves?.to ?? []).map((unit) => {
    const talent = talentText(story, unit);
    const later = unitDef(story, unit).evolves?.to.map((one) => talentText(story, one)) ?? [];
    const label = t("ladder.riseLabel", { unit: called, talent });
    return el(
      "div",
      { class: "talent" },
      el("strong", {}, talent),
      ...gains(story, squad.unit, unit).map((text) => el("span", {}, text)),
      ...(later.length > 0
        ? [el("span", { class: "muted" }, t("army.later", { talents: later.join(", ") }))]
        : []),
      ...(open.includes(unit)
        ? [priced(story, state, costOf(story, unit), t("ladder.rise"), label, () => onRise(squad.id, unit))]
        : []),
    );
  });
  const wanted = evolves && open.length === 0 ? evolves.experience - squad.experience : 0;
  return el(
    "section",
    {},
    el("h2", {}, t("army.tree")),
    ...(has.length > 0 ? [el("ul", { class: "talent-path" }, ...has)] : []),
    ...(wanted > 0 ? [el("p", { class: "muted" }, t("army.wanted", { experience: wanted }))] : []),
    ...(next.length > 0
      ? [el("div", { class: "talent-choice" }, ...next)]
      : [el("p", { class: "muted" }, t("ladder.highest"))]),
  );
}

/** The same as on the page of the equipment, seen from whoever carries it. Nothing as long as nothing was bought. */
function carries(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  { id, unit }: LadderSquad,
  called: string,
  onGive: OnSquad["onGive"],
): HTMLElement[] {
  const { gear = {} } = state;
  const owned = story.items?.filter((item) => Object.hasOwn(gear, item.id)) ?? [];
  const fits = owned.filter((item) => canCarry(story, item.id, unit));
  if (fits.length === 0) return [];
  const now = gearOf(state, id);
  const cards = fits.map((item) => {
    const by = state.squads.find((other) => other.id === gear[item.id]);
    const taken = by && by.id !== id;
    const name = itemName(story, item.id);
    const card = button("", () => onGive(item.id, item.id === now ? null : id), "gear-entry");
    card.setAttribute("aria-pressed", String(item.id === now));
    card.setAttribute("aria-label", t("army.giveLabel", { item: name, unit: called }));
    card.append(
      el("strong", {}, name),
      ...itemTexts(story, item).map((text) => el("span", {}, text)),
      ...(taken
        ? [el("span", { class: "muted" }, t("army.with", { unit: calledText(story, def, state, by) }))]
        : []),
    );
    return card;
  });
  const title = now ? t("squad.carries", { item: storyText(story.texts, `item.${now}`) }) : t("army.free");
  return [el("section", {}, el("h2", {}, title), el("div", { class: "talent-choice" }, ...cards))];
}
