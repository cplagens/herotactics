// The army that the player puts together for a free battle or an onslaught: who is in it, what is left, and who else could come.
import { type Army, armyWorth, fits, leftOf, ranksOf, type Slot } from "../../core/ladderCustom.ts";
import { type FreeChoice, unitsOf } from "../../core/ladderFree.ts";
import { t } from "../../i18n/i18n.ts";
import type { LadderDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { button, enable } from "../button.ts";
import { choiceCards } from "../choiceCards.ts";
import { el } from "../el.ts";
import { amountsText } from "../world/worldEventText.ts";
import type { UnitPicture } from "../world/worldInfo.ts";
import { unitCard } from "./unitCards.ts";

/** Of those who can be added now. Only as long as the page is open. */
let rank = 1;

/** Nothing for the other sizes. */
export function freeArmy(
  story: StoryPack,
  def: LadderDef,
  choice: FreeChoice,
  picture: UnitPicture,
  onChange: (choice: FreeChoice) => void,
): HTMLElement[] {
  if (!def.custom || choice.size !== def.custom.id) return [];
  const enemies = [
    { value: "same", title: t("free.same"), text: t("free.sameText") },
    { value: "drawn", title: t("free.drawn"), text: t("free.drawnText") },
  ] as const;
  const { own, army = [] } = choice;
  return [
    ...armyBuilder(story, def, { own, army }, picture, (next) => onChange({ ...choice, army: next })),
    choiceCards("enemies", t("free.enemies"), enemies, choice.drawn ? "drawn" : "same", (value) => {
      const { drawn: _, ...rest } = choice;
      onChange(value === "drawn" ? { ...rest, drawn: true } : rest);
    }),
  ];
}

/** `onChange` also comes with the same army: then something else has to be drawn anew. */
export function armyBuilder(
  story: StoryPack,
  def: LadderDef,
  { own, army }: { readonly own: string; readonly army: Army },
  picture: UnitPicture,
  onChange: (army: Army) => void,
): HTMLElement[] {
  const { custom } = def;
  if (!custom) return [];
  const unitOf = (slot: Slot) => unitsOf(story, def, own, { id: custom.id, squads: [slot] })[0] ?? "";
  const roles = (def.armies[own] ?? []).map((_, role) => role);
  const highest = Math.max(...roles.map((role) => ranksOf(story, def, own, role)));

  const members = [...new Map(army.map((slot) => [`${slot.rank} ${slot.role}`, slot])).values()]
    .sort((a, b) => a.role - b.role || a.rank - b.rank)
    .map((slot) => {
      const same = (one: Slot) => one.role === slot.role && one.rank === slot.rank;
      const unit = unitOf(slot);
      const count = army.filter(same).length;
      const name = count > 1 ? `${count} × ${unitName(story, unit)}` : unitName(story, unit);
      const less = button("−", () => {
        // Somebody has to fight
        if (army.length > 1) onChange(army.toSpliced(army.findIndex(same), 1));
      });
      less.setAttribute("aria-label", t("free.remove", { unit: unitName(story, unit) }));
      enable(less, army.length > 1);
      return el(
        "li",
        {},
        ...[picture(unit, own)].flatMap((canvas) => canvas ?? []),
        el("span", {}, name),
        less,
      );
    });

  const others = roles
    .filter((role) => rank <= ranksOf(story, def, own, role))
    .map((role) => {
      const slot = { role, rank };
      const unit = unitOf(slot);
      const price = amountsText(story, armyWorth(story, def, own, [slot]));
      const can = fits(story, def, own, [...army, slot]);
      const add = button(`${t("free.add")} · ${price}`, () => can && onChange([...army, slot]));
      add.setAttribute("aria-label", `${t("free.add")}: ${unitName(story, unit)}, ${price}`);
      enable(add, can);
      return unitCard(story, unit, own, picture, { below: [add] });
    });

  const ranks = Array.from({ length: highest }, (_, index) => {
    const value = String(index + 1);
    return { value, title: "★".repeat(index) || t("free.rankFirst"), text: t("free.rank", { rank: value }) };
  });
  return [
    el(
      "section",
      {},
      el("h2", {}, t("ladder.army", { count: army.length, limit: def.limit })),
      el(
        "p",
        { class: "ladder-purse", attrs: { role: "status" } },
        t("free.left", {
          left: amountsText(story, leftOf(story, def, own, army)) || "0",
          all: amountsText(story, custom.budget),
        }),
      ),
      el("ul", { class: "foes" }, ...members),
      choiceCards("rank", t("free.ranks"), ranks, String(rank), (next) => {
        rank = Number(next);
        onChange(army);
      }),
      el("div", { class: "city-cards" }, ...others),
    ),
  ];
}
