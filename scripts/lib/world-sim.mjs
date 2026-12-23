// Whole games on a world map, AI against AI. Used by agent/world.mjs, tested in test/scripts/world-sim.test.mjs.
import { playBattle } from "../../src/ai/battle/skill.ts";
import { planWorld } from "../../src/ai/strategy/play.ts";
import { activeFaction, apply } from "../../src/core/apply.ts";
import { toOffset } from "../../src/core/hex.ts";
import { unitDef } from "../../src/core/rules.ts";
import { viewFor } from "../../src/core/visibility.ts";
import { worldGame } from "../../src/core/world/fromStory.ts";
import { mightOf } from "../../src/core/world/might.ts";

// So many commands in one day mean that the AI runs in circles
const MAX_COMMANDS = 5000;

// `versus`: the level of everyone but the first faction, or of the first one if `swapped`. The rules know one level for
// the whole game, so each faction is asked, and gets its income, in a game of its own level.
export function playWorldGame(rules, world, options) {
  const { days, seed, level = "normal", versus = level, swapped = false, log = false } = options;
  const { starts } = [...rules.worlds, ...rules.recipes].find(({ id }) => id === world);
  const controllers = Object.fromEntries(starts.map(({ faction }) => [faction, "ai"]));
  let state = worldGame(rules, world, { controllers, difficulty: { battle: level, world: level }, seed });
  const [first] = state.world.factions;
  const levelOf = (faction) => ((faction === first) === swapped ? versus : level);
  const at = (game, faction) => ({ ...game, difficulty: { ...game.difficulty, world: levelOf(faction) } });
  const levels = Object.fromEntries(state.world.factions.map((faction) => [faction, levelOf(faction)]));
  const lines = [];
  const battles = { won: 0, lost: 0 };
  let today = 0;
  while (state.world.day <= days) {
    const faction = activeFaction(state);
    if (faction === null) break;
    const { day } = state.world;
    const view = viewFor(rules, at(state, faction), faction);
    const fights = state.battle && !state.battle.winner;
    const { command, reason } = fights
      ? { command: playBattle(rules, { ...view, world: null }), reason: "" }
      : planWorld(rules, view);
    // The end of a day brings the next one their income
    const { factions } = state.world;
    const next =
      command.type === "endDay" ? factions[(factions.indexOf(faction) + 1) % factions.length] : faction;
    const result = apply(rules, at(state, next), command);
    if (!result.ok) throw new Error(`day ${day}, ${faction}: ${result.reason} ${JSON.stringify(command)}`);
    if (log && !fights) lines.push(`${day} ${faction}: ${told(command, result.events)} (${reason})`);
    for (const event of result.events) {
      if (event.type === "battleSettled") battles[event.won ? "won" : "lost"]++;
    }
    state = result.state;
    today = state.world.day === day ? today + 1 : 0;
    if (today > MAX_COMMANDS) throw new Error(`day ${day}, ${faction}: no end`);
  }
  const { winner } = state.world;
  return {
    seed,
    lines,
    battles,
    winner,
    levels,
    day: state.world.day,
    factions: standing(rules, state.world),
    state,
  };
}

function told({ type, ...values }, events) {
  const place = ({ q, r }) => {
    const { column, row } = toOffset({ q, r });
    return `${column},${row}`;
  };
  if (type === "moveHero") {
    const { path } = events.find((event) => event.type === "heroMoved") ?? { path: values.path.slice(0, 1) };
    const others = events.filter((event) => event.type !== "heroMoved").map((event) => event.type);
    return [`${place(values.path[0])} → ${place(path.at(-1))}`, ...others].join(", ");
  }
  if (type === "closeBattle") return `battle ${events[0].won ? "won" : "lost"}`;
  return [type, values.building ?? values.unit ?? values.choice ?? values.skill ?? ""].join(" ").trim();
}

// How each faction does, in few numbers
function standing(rules, world) {
  const evolved = new Set(rules.units.flatMap(({ evolves }) => evolves?.to ?? []));
  const money = rules.resources.find(({ role }) => role === "money").id;
  return world.factions.map((faction) => {
    const heroes = world.heroes.filter((hero) => hero.faction === faction);
    return {
      faction,
      cities: world.cities.filter((city) => city.faction === faction).length,
      buildings: world.cities
        .filter((city) => city.faction === faction)
        .reduce((sum, city) => sum + city.buildings.length, 0),
      outposts: world.outposts.filter(({ owner }) => owner === faction).length,
      squads: heroes.reduce((sum, hero) => sum + hero.squads.length, 0),
      // Of those that cannot get any better
      best: heroes
        .flatMap(({ squads }) => squads)
        .filter(({ unit }) => evolved.has(unit) && !unitDef(rules, unit).evolves).length,
      money: world.purses[faction]?.[money] ?? 0,
      might: heroes.reduce((sum, hero) => sum + mightOf(rules, [hero, ...hero.squads]), 0),
      explored: world.explored[faction].length,
    };
  });
}

export function worldText(results) {
  const lines = results.flatMap((result) => result.lines);
  const cell = (value, width) => String(value).padStart(width);
  lines.push("seed  day  battles  faction     cities builds outposts squads best  money  might explored");
  for (const { seed, day, battles, factions, winner } of results) {
    for (const one of factions) {
      const numbers = [
        cell(one.cities, 6),
        cell(one.buildings, 7),
        cell(one.outposts, 9),
        cell(one.squads, 7),
        cell(one.best, 5),
        cell(one.money, 7),
      ];
      lines.push(
        `${cell(seed, 4)} ${cell(day, 4)} ${cell(`${battles.won}:${battles.lost}`, 8)}  ` +
          `${one.faction.padEnd(12)}${numbers.join("")}${cell(one.might, 7)}${cell(one.explored, 9)}${winner === one.faction ? "  won" : ""}`,
      );
    }
  }
  const days = results.flatMap(({ winner, day }) => (winner ? [day] : [])).sort((a, b) => a - b);
  const wins = Map.groupBy(
    results.filter(({ winner }) => winner),
    ({ winner }) => winner,
  );
  lines.push(
    `ended ${days.length} of ${results.length}, median day ${days[Math.floor(days.length / 2)] ?? "–"}` +
      [...wins].map(([faction, list]) => `, ${faction} ${list.length}`).join(""),
  );
  const duels = results.filter(({ levels }) => new Set(Object.values(levels)).size > 1);
  if (duels.length > 0) lines.push(duelText(duels));
  return lines.join("\n");
}

// Whoever has more might on the last day is ahead in a game without a winner
function duelText(duels) {
  const names = [...new Set(duels.flatMap(({ levels }) => Object.values(levels)))].sort();
  const parts = names.map((name) => {
    const mine = ({ faction }, { levels }) => levels[faction] === name;
    const won = duels.filter(({ winner, levels }) => winner && levels[winner] === name).length;
    const ahead = duels.filter((duel) => {
      const [best] = [...duel.factions].sort((a, b) => b.might - a.might);
      return !duel.winner && best && mine(best, duel);
    }).length;
    return `${name} ${won} won, ${ahead} ahead`;
  });
  return `levels  ${parts.join(" · ")}`;
}
