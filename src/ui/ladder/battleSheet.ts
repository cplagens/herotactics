// Before a battle that is the same for everybody: where it is and who stands there. And what came out of it, in one line.
import type { BattleState, Side } from "../../core/battle/state.ts";
import { type DailyResult, starsOf } from "../../core/ladderDaily.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { el } from "../el.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { lawText, placeInfo } from "./placeInfo.ts";

/** The names of both sides and of the place, for texts. */
export const namesOf = (story: StoryPack, { sides }: Pick<BattleState, "sides">, place: string) => ({
  own: storyText(story.texts, `faction.${sides.attacker}`),
  other: storyText(story.texts, `faction.${sides.defender}`),
  place: storyText(story.texts, `map.${place}`),
});

export function battleSheet(
  story: StoryPack,
  { place, law }: { readonly place: string; readonly law?: string },
  { sides, squads }: BattleState,
  picture: UnitPicture,
): HTMLElement[] {
  const names = namesOf(story, { sides }, place);
  const army = (title: string, side: Side) => {
    const counts = new Map<string, number>();
    for (const squad of squads)
      if (squad.side === side) counts.set(squad.unit, (counts.get(squad.unit) ?? 0) + 1);
    return el(
      "section",
      {},
      el("h2", {}, title),
      el(
        "ul",
        { class: "foes" },
        ...[...counts].map(([unit, count]) =>
          el(
            "li",
            {},
            ...[picture(unit, sides[side])].flatMap((canvas) => canvas ?? []),
            el("span", {}, count > 1 ? `${count} × ${unitName(story, unit)}` : unitName(story, unit)),
          ),
        ),
      ),
    );
  };
  return [
    el("p", {}, t("ladder.place", { map: names.place })),
    ...(law ? [el("p", {}, lawText(story, law))] : []),
    ...placeInfo(story, place).map((line) => el("p", {}, line)),
    army(t("daily.own", names), "attacker"),
    army(t("daily.other", names), "defender"),
  ];
}

/** "★★☆ Sieg in Runde 6, 4 von 6 stehen noch, 55 % Leben" */
export function resultText(result: DailyResult): string {
  const stars = starsOf(result);
  const { won, ...values } = result;
  return `${"★".repeat(stars)}${"☆".repeat(3 - stars)} ${t(won ? "daily.won" : "daily.lost", values)}`;
}
