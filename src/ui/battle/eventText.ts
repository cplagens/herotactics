// Events of a battle as lines of text, for the preview and the log.
import type { Foreseen, Span } from "../../core/battle/foresee.ts";
import { orderOf } from "../../core/battle/orders.ts";
import type { BattleState } from "../../core/battle/state.ts";
import type { BattleEvent } from "../../core/commands.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import { amountsText } from "../world/worldEventText.ts";
import { type Names, squadName, unitName } from "./names.ts";

/** What may happen, with both ends where luck decides. */
export function foreseenText(story: Names, battle: BattleState, { event, certain, span }: Foreseen): string {
  const text = eventText(story, battle, event, span);
  return certain ? text : t("event.possible", { text });
}

const spanText = ([least, most]: Span) => (least === most ? `${least}` : `${least}–${most}`);

export function eventText(
  story: Names,
  battle: BattleState,
  event: BattleEvent,
  span: Foreseen["span"] = null,
): string {
  const name = (id: string) => squadName(story, battle, id);
  const terrain = (id: string) => storyText(story.texts, `terrain.${id}`);
  const obstacle = (id: string) => storyText(story.texts, `obstacle.${id}`);
  // A shield that took nothing is not worth a word
  const shield = (absorbed: number, range: Span = [absorbed, absorbed]) =>
    range[1] > 0 ? ` ${t("event.absorbed", { absorbed: spanText(range) })}` : "";
  switch (event.type) {
    case "squadMoved":
      return t("event.squadMoved", { squad: name(event.squad), steps: event.path.length - 1 });
    case "squadPassed":
      return t("event.squadPassed", { squad: name(event.squad) });
    case "squadHit": {
      const { absorbed, counter } = event;
      const values = {
        squad: name(event.squad),
        target: name(event.target),
        damage: span ? spanText(span.damage) : event.damage,
        health: span ? spanText(span.health) : event.health,
      };
      const text = t(counter ? "event.squadCountered" : "event.squadHit", values);
      return text + shield(absorbed, span?.absorbed);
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
      if (event.deep) return t("event.squadLost", { squad: name(event.squad) });
      const { damage, absorbed, health } = event;
      return t("event.squadFell", { squad: name(event.squad), damage, health }) + shield(absorbed);
    }
    case "terrainChanged":
      return t("event.terrainChanged", { from: terrain(event.from), to: terrain(event.to) });
    case "groundGave":
      return t("event.groundGave", {
        squad: name(event.squad),
        from: terrain(event.from),
        to: terrain(event.to),
      });
    case "barrierRaised":
      return t("event.barrierRaised", {
        squad: name(event.squad),
        hexes: event.hexes.length,
        round: event.until,
      });
    case "barriersFell":
      return t("event.barriersFell", { hexes: event.hexes.length });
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
    case "obstacleRolled": {
      const values = { obstacle: obstacle(event.obstacle), steps: event.path.length - 1 };
      return t(event.lost ? "event.obstacleLost" : "event.obstacleRolled", values);
    }
    case "obstacleBurst":
      return t("event.obstacleBurst", {
        obstacle: obstacle(event.obstacle),
        hexes: event.hexes.length,
      });
    case "leverPulled":
      return t("event.leverPulled", {
        squad: name(event.squad),
        obstacle: obstacle(event.obstacle),
        hexes: event.changed.length,
      });
    case "waveCame":
      return t("event.waveCame", { number: event.number, count: event.squads.length });
    case "reservesCame":
      return t("event.reservesCame", {
        side: storyText(story.texts, `faction.${battle.sides[event.side]}`),
        squads: event.squads.map(({ id }) => name(id)).join(", "),
      });
    case "boonTaken":
      return t("event.boonTaken", {
        squad: name(event.squad),
        boon: storyText(story.texts, `boon.${event.boon}`),
      });
    case "orderGiven":
      return t("event.orderGiven", {
        order: storyText(story.texts, `order.${orderOf(story, battle, event.side)?.id}`),
      });
    case "lootTaken":
      return t("event.lootTaken", {
        squad: name(event.squad),
        obstacle: obstacle(event.obstacle),
        loot: amountsText(story, event.loot, true),
      });
    case "captiveFreed":
      return t("event.captiveFreed", {
        squad: name(event.squad),
        unit: unitName(story, event.freed.unit),
        health: event.freed.health,
      });
    case "engineFired":
      return t("event.engineFired", { squad: name(event.squad), obstacle: obstacle(event.obstacle) });
    case "groundBroke":
      return t(event.to === null ? "event.groundBurns" : "event.groundBroke", {
        squad: name(event.squad),
        hexes: event.hexes.length,
        terrain: event.to === null ? "" : storyText(story.texts, `terrain.${event.to}`),
      });
    case "obstacleBroken":
      return t(event.burnt ? "event.obstacleBurnt" : "event.obstacleBroken", {
        obstacle: obstacle(event.obstacle),
      });
    case "fireSpread":
      return t("event.fireSpread", { hexes: event.hexes.length, round: event.until });
    case "firesOut":
      return t("event.firesOut", { hexes: event.hexes.length });
    case "ringClosed":
      return t("event.ringClosed", { terrain: terrain(event.to) });
    case "groundGrew":
      return t("event.groundGrew", {
        terrain: terrain(event.changed[0]?.to ?? ""),
        hexes: event.changed.length,
      });
    case "groundBurnt":
      return t("event.groundBurnt", { hexes: event.hexes.length, terrain: terrain(event.to) });
    case "groundTurned":
      return t("event.groundTurned", { hexes: event.changed.length });
    case "mistMoved":
      return event.sight === null ? t("event.mistLifted") : t("event.mistCame", { hexes: event.sight });
    case "windBlew":
      return t("event.windBlew");
    case "stonesFell":
      return t("event.stonesFell", { terrain: terrain(event.to) });
    case "pointWon":
      return t("event.pointWon", {
        side: storyText(story.texts, `faction.${battle.sides[event.side]}`),
        points: event.points,
        needed: event.needed,
      });
    case "squadHarmed": {
      const values = { squad: name(event.squad), damage: event.damage, health: event.health };
      if (event.terrain === null) return t("event.squadBurned", values);
      const terrain = storyText(story.texts, `terrain.${event.terrain}`);
      return t("event.squadHarmed", { ...values, terrain });
    }
    case "squadCarried":
      return t("event.squadCarried", { squad: name(event.squad), steps: event.path.length - 1 });
    case "squadCrashed": {
      const { damage, absorbed, health } = event;
      const values = { squad: name(event.squad), obstacle: obstacle(event.obstacle), damage, health };
      return t("event.squadCrashed", values) + shield(absorbed);
    }
    case "trapSet":
      return t("event.trapSet", { squad: name(event.squad), harm: event.harm });
    case "trapSprung": {
      const { damage, absorbed, health } = event;
      return t("event.trapSprung", { squad: name(event.squad), damage, health }) + shield(absorbed);
    }
    case "poisonHurt":
      return t("event.poisonHurt", {
        squad: name(event.squad),
        damage: event.damage,
        health: event.health,
      });
    case "squadRouted":
      return t("event.squadRouted", { squad: name(event.squad) });
    case "squadWaited":
      return t("event.squadWaited", { squad: name(event.squad) });
    case "squadDefended":
      return t("event.squadDefended", { squad: name(event.squad) });
    case "sideRetreated":
      return t("event.sideRetreated", {
        side: storyText(story.texts, `faction.${battle.sides[event.side]}`),
        squad: name(event.squad),
        damage: event.damage,
      });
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
