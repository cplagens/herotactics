// Cards for units and squads in the camp of a ladder: values, talents, and what a squad can become.
import { costOf, type LadderSquad, type LadderState, risesOf } from "../../core/ladder.ts";
import { unitDef } from "../../core/rules.ts";
import { canPay } from "../../core/world/economy.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { skillTexts, unitFacts } from "../battle/squadText.ts";
import { button, enable } from "../button.ts";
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
  }: Partial<Record<"more" | "below" | "actions", readonly Node[]>> = {},
): HTMLElement {
  return el(
    "div",
    { class: "city-card unit-card" },
    ...[picture(unit, faction)].flatMap((canvas) => canvas ?? []),
    el(
      "div",
      { class: "city-text" },
      el("strong", {}, unitName(story, unit)),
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
  unit: string,
  text: string,
  label: string,
  onPress: () => void,
): HTMLElement {
  const cost = costOf(story, unit);
  const price = amountsText(story, cost);
  const can = canPay(purse, cost);
  const element = button(`${text} · ${price}`, () => can && onPress(), "primary");
  element.setAttribute("aria-label", `${label}, ${price}`);
  enable(element, can);
  return element;
}

export function squadCard(
  story: StoryPack,
  state: LadderState,
  squad: LadderSquad,
  picture: UnitPicture,
  onRise: (id: string, unit: string) => void,
): HTMLElement {
  const talents = talentsOf(story, squad.unit);
  const facts = [
    experienceText(story, squad),
    ...(talents.length > 0 ? [t("ladder.talents", { talents: talents.join(", ") })] : []),
  ];
  const forms = risesOf(story, squad).map((unit) => {
    const label = t("ladder.riseLabel", {
      unit: unitName(story, squad.unit),
      talent: talentText(story, unit),
    });
    return el(
      "div",
      { class: "talent" },
      el("strong", {}, talentText(story, unit)),
      ...gains(story, squad.unit, unit).map((text) => el("span", {}, text)),
      priced(story, state, unit, t("ladder.rise"), label, () => onRise(squad.id, unit)),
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
  return unitCard(story, squad.unit, state.faction, picture, {
    more: facts.map((text) => el("span", {}, text)),
    below: rises,
  });
}

/** A story may leave a squad only one way to rise, which then needs no name. */
const talentText = (story: StoryPack, unit: string): string => {
  const { talent } = unitDef(story, unit);
  return talent ? storyText(story.texts, `talent.${talent}`) : unitName(story, unit);
};

/** Everything it has chosen on its way, the first one first. */
function talentsOf(story: StoryPack, unit: string): string[] {
  const before = story.units.find(({ evolves }) => evolves?.to.includes(unit));
  const own = unitDef(story, unit).talent ? [talentText(story, unit)] : [];
  return before ? [...talentsOf(story, before.id), ...own] : own;
}

function experienceText(story: StoryPack, squad: LadderSquad): string {
  const { evolves } = unitDef(story, squad.unit);
  if (!evolves) return t("ladder.highest");
  if (risesOf(story, squad).length > 0) return t("ladder.ready");
  return t("ladder.experience", { experience: squad.experience, needed: evolves.experience });
}

/** Only what changes: "Health +7", "Push: …". */
function gains(story: StoryPack, from: string, to: string): string[] {
  const [before, after] = [unitDef(story, from), unitDef(story, to)];
  const more = (value: "health" | "attack" | "armour" | "speed" | "initiative") =>
    after[value] === before[value] ? null : signedText(after[value] - before[value]);
  const [health, attack, armour] = [more("health"), more("attack"), more("armour")];
  const [speed, initiative] = [more("speed"), more("initiative")];
  const values = [
    ...(health ? [t("ladder.health", { health })] : []),
    ...(attack ? [t("squad.attack", { attack })] : []),
    ...(armour ? [t("squad.armour", { armour })] : []),
    ...(speed ? [t("squad.speed", { speed })] : []),
    ...(initiative ? [t("squad.initiative", { initiative })] : []),
  ];
  const known = skillTexts(story, from);
  return [values.join(" · "), ...skillTexts(story, to).filter((text) => !known.includes(text))];
}
