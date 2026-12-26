// Cards for units and squads in the camp of a ladder: values, talents, and what a squad can become.
import {
  canDismiss,
  canTrain,
  costOf,
  type LadderSquad,
  type LadderState,
  neededBy,
  refundOf,
  risesOf,
  shieldOf,
} from "../../core/ladder.ts";
import { nameOf } from "../../core/ladderDeeds.ts";
import { armedUnit, gearOf } from "../../core/ladderGear.ts";
import { kindOf, unitDef } from "../../core/rules.ts";
import { canPay } from "../../core/world/economy.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { Amounts, LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { skillTexts, unitFacts } from "../battle/squadText.ts";
import { button, enable, sureButton } from "../button.ts";
import { el } from "../el.ts";
import { amountsText, signedText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";

export function unitCard(
  story: StoryPack,
  unit: string,
  faction: string,
  picture: UnitPicture,
  {
    more = [],
    below = [],
    actions = [],
    title = unitName(story, unit),
  }: Partial<Record<"more" | "below" | "actions", readonly Node[]>> & { readonly title?: string } = {},
): HTMLElement {
  return el(
    "div",
    { class: "city-card unit-card" },
    ...[picture(kindOf(unit), faction)].flatMap((canvas) => canvas ?? []),
    el(
      "div",
      { class: "city-text" },
      el("strong", {}, title),
      ...more,
      el("span", { class: "muted" }, unitFacts(story, unit).join(" · ")),
      ...skillTexts(story, unit).map((text) => el("span", {}, text)),
      ...below,
    ),
    ...actions,
  );
}

/** A button that says what it costs. Too expensive: it stays, so that everybody knows what to save for. */
export function priced(
  story: StoryPack,
  { purse }: LadderState,
  cost: Amounts,
  text: string,
  label: string,
  onPress: () => void,
): HTMLElement {
  const price = amountsText(story, cost);
  const can = canPay(purse, cost);
  const element = button(`${text} · ${price}`, () => can && onPress(), "primary");
  element.setAttribute("aria-label", `${label}, ${price}`);
  enable(element, can);
  return element;
}

/** "Hanno, Swordsman", or only what it is in a ladder without names. */
export function calledText(
  story: StoryPack,
  def: LadderDef,
  state: Pick<LadderState, "faction">,
  squad: Pick<LadderSquad, "name" | "unit">,
): string {
  const [name, unit] = [nameOf(def, state, squad), unitName(story, squad.unit)];
  return name === null ? unit : t("ladder.called", { name, unit });
}

function deedsText({ deeds }: LadderSquad): string[] {
  if (!deeds) return [];
  return [t("ladder.deeds", deeds), ...(deeds.leaders > 0 ? [t("ladder.deedsLeaders", deeds)] : [])];
}

export function squadCard(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  squad: LadderSquad,
  picture: UnitPicture,
  {
    onRise,
    onTrain,
    onDismiss,
  }: {
    readonly onRise: (id: string, unit: string) => void;
    readonly onTrain: (id: string) => void;
    readonly onDismiss: (id: string) => void;
  },
): HTMLElement {
  const talents = talentsOf(story, squad.unit);
  const item = gearOf(state, squad.id);
  const called = calledText(story, def, state, squad);
  const facts = [
    experienceText(story, def, squad),
    ...(squad.level ? [levelText(def, squad.level)] : []),
    ...(item ? [t("squad.carries", { item: storyText(story.texts, `item.${item}`) })] : []),
    ...(talents.length > 0 ? [t("ladder.talents", { talents: talents.join(", ") })] : []),
    ...deedsText(squad),
  ];
  const forms = risesOf(story, squad).map((unit) => {
    const label = t("ladder.riseLabel", {
      unit: called,
      talent: talentText(story, unit),
    });
    return el(
      "div",
      { class: "talent" },
      el("strong", {}, talentText(story, unit)),
      ...gains(story, squad.unit, unit).map((text) => el("span", {}, text)),
      priced(story, state, costOf(story, unit), t("ladder.rise"), label, () => onRise(squad.id, unit)),
    );
  });
  const rises =
    forms.length > 0
      ? [
          el(
            "details",
            { class: "talents" },
            el("summary", { class: "button" }, t("ladder.chooseTalent")),
            el("div", {}, ...forms),
          ),
        ]
      : [];
  return unitCard(story, armedUnit(state, squad), state.faction, picture, {
    title: called,
    more: facts.map((text) => el("span", {}, text)),
    below: [
      ...rises,
      ...training(story, def, state, squad, onTrain),
      ...(canDismiss(def, state) ? [leaving(story, def, squad, called, onDismiss)] : []),
    ],
  });
}

function leaving(
  story: StoryPack,
  def: LadderDef,
  squad: LadderSquad,
  called: string,
  onDismiss: (id: string) => void,
): HTMLElement {
  const back = amountsText(story, refundOf(story, def, squad), true);
  const text = [t("ladder.dismiss"), back].filter(Boolean).join(" · ");
  const label = `${t("ladder.dismissLabel", { unit: called })}, ${back}`;
  return sureButton(text, t("ladder.dismissSure"), () => onDismiss(squad.id), { extra: "quiet", label });
}

/** "Level 2: begins each battle with shield 4". */
export const levelText = (def: LadderDef, level: number): string =>
  t("ladder.level.now", { level, shield: shieldOf(def, level) });

function training(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  squad: LadderSquad,
  onTrain: (id: string) => void,
): HTMLElement[] {
  if (!def.levels || !canTrain(story, def, squad)) return [];
  const label = t("ladder.trainLabel", { unit: calledText(story, def, state, squad) });
  const text = t("ladder.train", { shield: def.levels.shield });
  return [priced(story, state, def.levels.cost, text, label, () => onTrain(squad.id))];
}

/** A story may leave a squad only one way to rise, which then needs no name. */
export const talentText = (story: StoryPack, unit: string): string => {
  const { talent } = unitDef(story, unit);
  return talent ? storyText(story.texts, `talent.${talent}`) : unitName(story, unit);
};

/** Everything it has chosen on its way, the first one first. */
export function talentsOf(story: StoryPack, unit: string): string[] {
  const before = story.units.find(({ evolves }) => evolves?.to.includes(unit));
  const own = unitDef(story, unit).talent ? [talentText(story, unit)] : [];
  return before ? [...talentsOf(story, before.id), ...own] : own;
}

function experienceText(story: StoryPack, def: LadderDef, squad: LadderSquad): string {
  const needed = neededBy(story, def, squad);
  if (needed === null) return t("ladder.highest");
  if (canTrain(story, def, squad)) return t("ladder.readyToTrain");
  if (risesOf(story, squad).length > 0) return t("ladder.ready");
  return t("ladder.experience", { experience: squad.experience, needed });
}

type Values = Partial<Record<"health" | "attack" | "armour" | "speed" | "range" | "initiative", number>>;

/** Only what is not 0: "Health +7". */
export function valueTexts(values: Values): string[] {
  const more = (value: keyof Values) => (values[value] ? signedText(values[value]) : null);
  const [health, attack, armour] = [more("health"), more("attack"), more("armour")];
  const [speed, range, initiative] = [more("speed"), more("range"), more("initiative")];
  return [
    ...(health ? [t("ladder.health", { health })] : []),
    ...(attack ? [t("squad.attack", { attack })] : []),
    ...(armour ? [t("squad.armour", { armour })] : []),
    ...(speed ? [t("squad.speed", { speed })] : []),
    ...(range ? [t("ladder.range", { range })] : []),
    ...(initiative ? [t("squad.initiative", { initiative })] : []),
  ];
}

/** Only what changes: "Health +7", "Push: …". */
function gains(story: StoryPack, from: string, to: string): string[] {
  const [before, after] = [unitDef(story, from), unitDef(story, to)];
  const values = valueTexts({
    health: after.health - before.health,
    attack: after.attack - before.attack,
    armour: after.armour - before.armour,
    speed: after.speed - before.speed,
    range: after.range - before.range,
    initiative: after.initiative - before.initiative,
  });
  const known = skillTexts(story, from);
  return [values.join(" · "), ...skillTexts(story, to).filter((text) => !known.includes(text))];
}
