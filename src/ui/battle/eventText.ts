// Events of a battle as lines of text, for the preview and the log.
import type { BattleState } from "../../core/battle/state.ts";
import type { GameEvent } from "../../core/commands.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { squadName } from "./names.ts";

type Names = Pick<StoryPack, "heroes" | "texts">;

export function eventText(story: Names, battle: BattleState, event: GameEvent): string {
  const name = (id: string) => squadName(story, battle, id);
  const terrain = (id: string) => storyText(story.texts, `terrain.${id}`);
  // A shield that took nothing is not worth a word
  const shield = (absorbed: number) => (absorbed > 0 ? ` ${t("event.absorbed", { absorbed })}` : "");
  switch (event.type) {
    case "squadMoved":
      return t("event.squadMoved", { squad: name(event.squad), steps: event.path.length - 1 });
    case "squadHit": {
      const { damage, absorbed, health, counter } = event;
      const values = { squad: name(event.squad), target: name(event.target), damage, health };
      return t(counter ? "event.squadCountered" : "event.squadHit", values) + shield(absorbed);
    }
    case "spellCast":
      return t("event.spellCast", {
        squad: name(event.squad),
        spell: storyText(story.texts, `spell.${event.spell}`),
        power: event.power,
      });
    case "squadShoved":
      return t("event.squadShoved", { target: name(event.target), steps: event.path.length - 1 });
    case "squadFell": {
      const { damage, absorbed, health } = event;
      return t("event.squadFell", { squad: name(event.squad), damage, health }) + shield(absorbed);
    }
    case "terrainChanged":
      return t("event.terrainChanged", { from: terrain(event.from), to: terrain(event.to) });
    case "squadShielded":
      return t("event.squadShielded", { target: name(event.target), shield: event.shield });
    case "squadHealed":
      return t("event.squadHealed", {
        target: name(event.target),
        amount: event.amount,
        health: event.health,
      });
    case "squadPoisoned":
      return t("event.squadPoisoned", {
        target: name(event.target),
        damage: event.damage,
        turns: event.turns,
      });
    case "areaStruck":
      return t("event.areaStruck", { squad: name(event.squad), hexes: event.hexes.length });
    case "poisonHurt":
      return t("event.poisonHurt", {
        squad: name(event.squad),
        damage: event.damage,
        health: event.health,
      });
    case "squadRouted":
      return t("event.squadRouted", { squad: name(event.squad) });
    case "roundStarted":
      return t("event.roundStarted", { round: event.round });
    case "turnStarted":
      return t("event.turnStarted", { squad: name(event.squad) });
    case "battleEnded":
      return t("event.battleEnded", {
        side: storyText(story.texts, `faction.${battle.sides[event.winner]}`),
      });
  }
}
