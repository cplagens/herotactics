// Values of a squad and what its abilities and spells do, as short texts.

import { strikeRange } from "../../core/battle/reach.ts";
import type { Squad } from "../../core/battle/state.ts";
import { heroDef, itemOf, type Rules, spellDef, unitDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { AbilityDef, OrderDef, StoryPack, UpheavalDef } from "../../story/types.ts";

export function squadFacts(story: StoryPack, squad: Squad): string[] {
  const { health, attack, armour, speed, range, initiative } = unitDef(story, squad.unit);
  const facts = [
    t(strikeRange(story, squad.unit) > 1 ? "squad.ranged" : "squad.melee"),
    t("squad.health", { health: squad.health, most: health }),
    t("squad.attack", { attack }),
    t("squad.armour", { armour }),
    t("squad.speed", { speed }),
    t("squad.range", { range }),
    t("squad.initiative", { initiative }),
  ];
  const item = itemOf(squad.unit);
  if (item) facts.push(t("squad.carries", { item: storyText(story.texts, `item.${item}`) }));
  if (squad.power > 0) facts.push(t("squad.power", { power: squad.power }));
  if (squad.shield > 0) facts.push(t("squad.shield", { shield: squad.shield }));
  if (squad.poison) facts.push(t("squad.poison", squad.poison));
  if (squad.defending) facts.push(t("squad.defending"));
  return facts;
}

/** The same for somebody who is not in a battle. */
export function unitFacts(rules: Rules, unit: string): string[] {
  const { health, attack, armour, speed, range, initiative } = unitDef(rules, unit);
  return [
    t(strikeRange(rules, unit) > 1 ? "squad.ranged" : "squad.melee"),
    t("ladder.health", { health }),
    t("squad.attack", { attack }),
    t("squad.armour", { armour }),
    t("squad.speed", { speed }),
    t("squad.range", { range }),
    t("squad.initiative", { initiative }),
  ];
}

/** Everything a unit can do besides its normal attack, by name. */
export function skillTexts(story: StoryPack, unit: string): string[] {
  const { abilities = [], range, steady, fury, upheaval } = unitDef(story, unit);
  return [
    ...abilities.map((ability) => `${t(`ability.${ability.use}`)}: ${abilityText(story, ability, range)}`),
    ...(steady ? [t("squad.steady")] : []),
    ...(fury ? [t("squad.fury", { percent: fury })] : []),
    ...(upheaval ? [upheavalText(story, upheaval)] : []),
    ...(heroDef(story, unit)?.spells ?? []).map(
      (id) => `${storyText(story.texts, `spell.${id}`)}: ${abilityText(story, spellDef(story, id), range)}`,
    ),
  ];
}

function upheavalText(story: Pick<StoryPack, "texts">, { radius, to, burn }: UpheavalDef): string {
  if (burn) return t("squad.upheavalBurns", { radius, ...burn });
  return t("squad.upheaval", { radius, terrain: storyText(story.texts, `terrain.${to}`) });
}

/** `ownRange`: range of the normal attack, which counts if the ability has none of its own. */
export function abilityText(story: Pick<StoryPack, "texts">, ability: AbilityDef, ownRange: number): string {
  const range = t("squad.range", { range: ability.range ?? ownRange });
  return `${effectText(story, ability)} ${range}.`;
}

function effectText(story: Pick<StoryPack, "texts">, ability: AbilityDef): string {
  const terrain = (id: string) => storyText(story.texts, `terrain.${id}`);
  switch (ability.use) {
    case "pull":
      return t("abilityInfo.pull", { distance: ability.distance });
    case "push":
      return t("abilityInfo.push", { distance: ability.distance });
    case "changeTerrain":
      return t("abilityInfo.changeTerrain", {
        from: ability.from.map(terrain).join(", "),
        to: terrain(ability.to),
      });
    case "shield":
      return t("abilityInfo.shield", { amount: ability.amount });
    case "heal":
      return t("abilityInfo.heal", { amount: ability.amount });
    case "poison":
      return t("abilityInfo.poison", { amount: ability.amount, turns: ability.turns });
    case "barrier":
      return t("abilityInfo.barrier", { hexes: 1 + 2 * ability.spread, rounds: ability.rounds });
    case "trap":
      return t("abilityInfo.trap", { harm: ability.harm });
    case "blast": {
      const text = t("abilityInfo.blast", { attack: ability.attack, radius: ability.radius });
      return ability.burn ? `${text} ${t("abilityInfo.burn", { ...ability.burn })}` : text;
    }
  }
}

/** The order of a faction, without its name. */
export function orderText(order: OrderDef): string {
  switch (order.use) {
    case "shield":
      return t("order.shield", { amount: order.amount });
    case "heal":
      return t("order.heal", { amount: order.amount });
    case "reload":
      return t("order.reload");
    case "guard":
      return t("order.guard");
    case "repel":
      return t("order.repel", { hexes: order.distance });
    case "strike":
      return t("order.strike", { harm: order.harm });
    case "poison":
      return t("order.poison", { amount: order.amount, turns: order.turns });
    case "burn":
      return t("order.burn", { harm: order.harm });
  }
}
