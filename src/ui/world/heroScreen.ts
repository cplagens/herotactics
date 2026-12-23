// The hero: level, skills to choose from, and how far the squads are.
import { findSkill, unitDef } from "../../core/rules.ts";
import { takersFor } from "../../core/world/heroes.ts";
import { experienceFor, levelOf, skillOffers } from "../../core/world/learning.ts";
import type { Hero, WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { SkillDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { el } from "../el.ts";
import { card, dialogHeader, fillDialog, group, type OnCommand, offer } from "./dialog.ts";
import { evolveOffers, progressFacts, skillEffects } from "./progress.ts";
import type { UnitPicture } from "./worldInfo.ts";

export type HeroScreen = {
  readonly element: HTMLDialogElement;
  /** Null closes it. */
  readonly show: (world: WorldState, hero: Hero | null) => void;
};

export function heroScreen(
  story: StoryPack,
  picture: UnitPicture,
  onCommand: OnCommand,
  onClose: () => void,
): HeroScreen {
  const element = el("dialog", { class: "city-screen", on: { close: onClose } });
  const facts = (skill: SkillDef) => [t(`hero.path.${skill.path}`), ...skillEffects(story, skill)];
  const nameOf = ({ id }: SkillDef) => storyText(story.texts, `skill.${id}`);

  const show: HeroScreen["show"] = (world, hero) => {
    if (!hero) {
      if (element.open) element.close();
      return;
    }
    const level = levelOf(hero);
    const experience = { experience: hero.experience, next: experienceFor(level + 1) };
    const choices = skillOffers(story, hero).map((skill) => {
      const command = { type: "learn", hero: hero.id, skill: skill.id } as const;
      return card(
        nameOf(skill),
        facts(skill),
        offer(t("hero.learn"), nameOf(skill), null, command, onCommand),
      );
    });
    const skills = hero.skills.map((id) => findSkill(story, id));
    fillDialog(
      element,
      dialogHeader(
        element,
        t("hero.title", { hero: unitName(story, hero.unit), level }),
        el("span", {}, t("hero.experience", experience)),
      ),
      ...(choices.length > 0 ? [group(t("hero.choose", { level: hero.skills.length + 2 }), choices)] : []),
      group(
        t("hero.skills"),
        skills.map((skill) => card(nameOf(skill), facts(skill), "")),
        skills.length === 0 ? t("hero.noSkills") : "",
      ),
      group(
        t("battle.squads"),
        hero.squads.map((squad) => {
          const health = t("squad.health", { health: squad.health, most: unitDef(story, squad.unit).health });
          const offers = el(
            "div",
            { class: "city-actions" },
            ...evolveOffers(story, world, hero, squad, onCommand),
            ...takersFor(world, hero).map((to) => {
              const command = { type: "handOver", hero: hero.id, squad: squad.id, to: to.id } as const;
              const text = t("squad.handOver", { hero: unitName(story, to.unit) });
              return offer(text, `${unitName(story, squad.unit)} ${squad.id}`, null, command, onCommand);
            }),
          );
          const text = [health, ...progressFacts(story, squad)];
          return card(unitName(story, squad.unit), text, offers, picture(squad.unit, hero.faction));
        }),
      ),
    );
  };
  return { element, show };
}
