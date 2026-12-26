// Names of what fights in a battle, in the words of the story.
import { everybody } from "../../core/battle/reserves.ts";
import type { BattleState, Squad, SquadId } from "../../core/battle/state.ts";
import { kindOf } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";

/** `called`: squads with a name of their own, by id. `note`: what the player wants to keep in mind in this battle. */
export type Names = Pick<StoryPack, "factions" | "heroes" | "texts"> & {
  readonly called?: ReadonlyMap<SquadId, string>;
  readonly note?: string;
};

/** What it carries is not part of its name. */
export function unitName(story: Pick<StoryPack, "heroes" | "texts">, id: string): string {
  const unit = kindOf(id);
  const kind = story.heroes.some((hero) => hero.id === unit) ? "hero" : "unit";
  return storyText(story.texts, `${kind}.${unit}`);
}

export function squadName(story: Names, battle: BattleState, id: SquadId): string {
  const own = story.called?.get(id);
  if (own !== undefined) return own;
  const squad = everybody(battle).find((candidate) => candidate.id === id);
  return squad ? unitName(story, squad.unit) : id;
}

/** What it is as well: "Hanno, Swordsman". */
export function fullName(story: Names, { id, unit }: Pick<Squad, "id" | "unit">): string {
  const name = story.called?.get(id);
  return name === undefined
    ? unitName(story, unit)
    : t("ladder.called", { name, unit: unitName(story, unit) });
}

/**
 * Two letters for each unit, for tokens without a picture: the first one and the next that keeps it apart from the
 * others. The order of the pack decides, so a unit has the same letters in every battle.
 */
export function unitLetters(
  story: Pick<StoryPack, "heroes" | "units" | "texts">,
): ReadonlyMap<string, string> {
  const letters = new Map<string, string>();
  const used = new Set<string>();
  for (const { id } of [...story.units, ...story.heroes]) {
    const [first = "?", ...rest] = [...unitName(story, id).replace(/[^\p{L}\p{N}]/gu, "")];
    const options = rest.map((letter) => first.toUpperCase() + letter.toLowerCase());
    const choice = options.find((option) => !used.has(option)) ?? options[0] ?? first;
    used.add(choice);
    letters.set(id, choice);
  }
  return letters;
}
