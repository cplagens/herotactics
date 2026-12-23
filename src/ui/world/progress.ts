// Experience in words and buttons: used by the city and by the page of the hero.
import { unitDef } from "../../core/rules.ts";
import { evolveCost, evolveRefusal } from "../../core/world/learning.ts";
import type { ArmySquad, Hero, WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { SkillDef, StoryPack } from "../../story/types.ts";
import { unitName } from "../battle/names.ts";
import { type OnCommand, offer } from "./dialog.ts";
import { amountsText } from "./worldEventText.ts";

/** What a skill is good for, one line for each effect. */
export function skillEffects(story: Pick<StoryPack, "texts">, skill: SkillDef): string[] {
  const { shield, teach, power, heal, march, sight, income } = skill;
  return [
    ...(shield ? [t("skill.shield", { shield })] : []),
    ...(teach ? [t("skill.teach", { teach })] : []),
    ...(power ? [t("skill.power", { power })] : []),
    ...(heal ? [t("skill.heal", { heal })] : []),
    ...(march ? [t("skill.march", { march })] : []),
    ...(sight ? [t("skill.sight", { sight })] : []),
    ...(income ? [t("world.income", { income: amountsText(story, income, true) })] : []),
  ];
}

/** Empty for a squad that is what it can be. */
export function progressFacts(story: StoryPack, { unit, experience }: ArmySquad): string[] {
  const { evolves } = unitDef(story, unit);
  if (!evolves) return [];
  const needed = evolves.experience;
  return [
    t("squad.experience", { experience: Math.min(experience, needed), needed }),
    ...evolves.to.map((to) => {
      const building = story.buildings.find(({ recruits = [] }) => recruits.includes(to));
      return t("squad.evolves", {
        unit: unitName(story, to),
        cost: amountsText(story, evolveCost(story, unit, to)),
        building: building ? storyText(story.texts, `building.${building.id}`) : "–",
      });
    }),
  ];
}

/** Once a squad has enough experience: a button for each form, or what is missing for it. */
export function evolveOffers(
  story: StoryPack,
  world: WorldState,
  hero: Hero,
  squad: ArmySquad,
  onCommand: OnCommand,
): HTMLElement[] {
  return (unitDef(story, squad.unit).evolves?.to ?? []).flatMap((unit) => {
    const refusal = evolveRefusal(story, world, hero, squad, unit);
    if (refusal === "notReady") return [];
    const text = t("squad.evolve", { unit: unitName(story, unit) });
    const command = { type: "evolve", hero: hero.id, squad: squad.id, unit } as const;
    return [offer(text, `${unitName(story, squad.unit)} ${squad.id}`, refusal, command, onCommand)];
  });
}
