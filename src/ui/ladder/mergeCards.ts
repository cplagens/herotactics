// In the camp of a ladder: two squads become one. Tick two, see what they can be, pay.
import type { LadderState } from "../../core/ladder.ts";
import { mergedForms, mergersOf } from "../../core/ladderMerge.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { tickCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { calledText, levelText, priced, talentsOf, talentText, unitCard } from "./unitCards.ts";

export type OnMerge = (ids: readonly string[], unit: string) => void;

/** Nothing as long as nobody can merge. */
export function mergeSection(
  story: StoryPack,
  def: LadderDef,
  state: LadderState,
  victories: number,
  picture: UnitPicture,
  onMerge: OnMerge,
): HTMLElement[] {
  const { merge } = def;
  const squads = mergersOf(story, def, state, victories);
  const kind = merge && def.armies[state.faction]?.[merge.role];
  if (!merge || !kind || squads.length === 0) return [];
  const cards = squads.map((squad) => {
    const { id, unit, level } = squad;
    const talents = talentsOf(story, unit);
    const text = [
      ...(talents.length > 0 ? [t("ladder.talents", { talents: talents.join(", ") })] : []),
      ...(level ? [levelText(def, level)] : []),
    ].join(" · ");
    return { value: id, title: calledText(story, def, state, squad), text };
  });
  const outcome = el("div", { class: "city-cards", attrs: { "aria-live": "polite" } });
  const show = (ids: readonly string[]) => {
    const forms = mergedForms(story, def, state, victories, ids);
    const hint = ids.length === 2 ? "ladder.mergeSame" : "ladder.mergeTwo";
    outcome.replaceChildren(
      ...(forms.length === 0 ? [el("p", { class: "muted" }, t(hint))] : []),
      ...forms.map((unit) => {
        const talent = talentText(story, unit);
        const label = t("ladder.mergeLabel", { unit: unitName(story, unit), talent });
        const pay = priced(story, state, merge.cost, t("ladder.merge"), label, () => onMerge(ids, unit));
        return unitCard(story, unit, state.faction, picture, {
          more: [el("span", {}, t("ladder.talents", { talents: talent }))],
          below: [pay],
        });
      }),
    );
  };
  show([]);
  return [
    el(
      "details",
      { class: "talents merge" },
      el("summary", { class: "button" }, t("ladder.mergeOpen")),
      el(
        "div",
        {},
        el("p", {}, t("ladder.mergeInfo", { unit: storyText(story.texts, `unit.${kind}`) })),
        tickCards("merge", t("ladder.mergeWho"), cards, [], show),
        outcome,
      ),
    ),
  ];
}
