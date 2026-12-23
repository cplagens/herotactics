// AI against AI in bulk, for `npm run sim` and its tests. Battles do not depend on each other or on their order, so
// they can be shared out among threads.
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { applyBattle } from "../../src/core/battle/apply.ts";
import { findSquad, startBattle } from "../../src/core/battle/state.ts";
import { readMap } from "../../src/core/map.ts";
import { createRng, nextRandom, seedRng } from "../../src/core/rng.ts";
import { moveCostOf } from "../../src/core/rules.ts";

// Columns at the edge of the map where a side can stand at the start
const ZONE = 3;
// Longer battles count as undecided
export const MAX_ROUNDS = 30;

// Units of a faction carry its id in front ("harbour.guard"); those without a dot belong to everyone
const unitsOf = (rules, faction) =>
  rules.units.filter(({ id }) => !id.includes(".") || id.startsWith(`${faction}.`)).map(({ id }) => id);

// Battle number `index`. Two in a row are the same armies on the same places, only attacker and defender swap:
// neither the map nor the first turn then favours a faction. With `versus` it is four in a row: the AIs swap as well.
export function simBattle(rules, { seed, index, squads, versus }) {
  const rng = createRng(seedRng(seed + Math.floor(index / (versus ? 4 : 2)), "sim"));
  const [one, two] = rules.factions.map(({ id }) => id);
  const map = readMap(rng.pick(rules.maps));
  const heroes = [one, two].map((faction) => rules.heroes.filter((hero) => hero.faction === faction));
  const armies = new Map(
    [one, two].map((faction, position) => {
      const units = unitsOf(rules, faction);
      const army = Array.from({ length: squads }, () => rng.pick(units));
      // A hero on one side only would measure the hero, not the factions
      if (heroes.every((list) => list.length > 0)) army.push(rng.pick(heroes[position]).id);
      return [faction, army];
    }),
  );
  const [attacker, defender] = index % 2 === 0 ? [one, two] : [two, one];
  const columns = [...map.values()].map(({ hex }) => columnOf(hex));
  const last = Math.max(...columns);
  const place = (faction, prefix, inZone) => {
    const free = rng.shuffled([...map.values()].filter(({ hex }) => inZone(columnOf(hex))));
    return armies.get(faction).map((unit, position) => {
      const at = free.findIndex(({ terrain }) => moveCostOf(rules, unit, terrain) !== null);
      if (at < 0) throw new Error(`no room for ${squads} squads of ${faction}`);
      const [{ hex }] = free.splice(at, 1);
      return { id: `${prefix}${position + 1}`, unit, hex };
    });
  };
  return startBattle(rules, {
    board: map,
    sides: {
      attacker: { faction: attacker, squads: place(attacker, "a", (column) => column < ZONE) },
      defender: { faction: defender, squads: place(defender, "d", (column) => column > last - ZONE) },
    },
  });
}

const columnOf = ({ q, r }) => q + Math.floor(r / 2);

// A level ("hard") or a search budget without mistakes (3000)
export const skillOf = (level) => SKILLS[level] ?? { budget: Number(level), mistakes: 0 };

// Plays to the end and returns what counts for the statistics
export function playSim(rules, { budget, versus, ...options }) {
  let battle = simBattle(rules, { ...options, versus });
  // The faction whose AI thinks with the budget `versus`, if there is one
  const other = versus ? rules.factions[Math.floor(options.index / 2) % 2].id : null;
  let random = seedRng(options.seed + options.index, "play");
  const skillNow = ({ sides, squads, active }) =>
    sides[squads.find(({ id }) => id === active).side] === other ? skillOf(versus) : skillOf(budget);
  const damage = {};
  const poisoners = {};
  while (!battle.winner && battle.round <= MAX_ROUNDS) {
    const result = applyBattle(rules, battle, chooseBattleCommand(rules, battle, skillNow(battle), random));
    random = nextRandom(random);
    if (!result.ok) throw new Error(`the AI broke a rule: ${result.reason}`);
    for (const event of result.events) {
      if (event.type === "squadPoisoned") poisoners[event.target] = findSquad(battle, event.squad).unit;
      if (event.type === "poisonHurt") {
        const unit = poisoners[event.squad];
        damage[unit] = (damage[unit] ?? 0) + event.damage;
      }
      if (event.type !== "squadHit") continue;
      const { unit, side } = findSquad(battle, event.squad);
      // Hits on own squads are no merit
      if (findSquad(battle, event.target).side !== side) damage[unit] = (damage[unit] ?? 0) + event.damage;
    }
    battle = result.battle;
  }
  return {
    winner: battle.winner && battle.sides[battle.winner],
    side: battle.winner,
    ai: battle.winner && (battle.sides[battle.winner] === other ? "versus" : "budget"),
    rounds: Math.min(battle.round, MAX_ROUNDS),
    squads: battle.squads.map(({ unit, side }) => ({ unit, won: side === battle.winner })),
    damage,
  };
}

// The results as text: few lines, the rest is one line per unit
export function simText(rules, results, { budget, versus } = {}) {
  const percent = (part, whole) => (whole === 0 ? "–" : `${Math.round((100 * part) / whole)} %`);
  const count = (test) => results.filter(test).length;
  const total = results.length;
  const rounds = results.map((result) => result.rounds).sort((a, b) => a - b);
  const at = (share) => rounds[Math.min(total - 1, Math.floor(total * share))];
  const lines = [
    `${total} battles`,
    `wins    ${rules.factions
      .slice(0, 2)
      .map(
        ({ id }) =>
          `${id} ${percent(
            count(({ winner }) => winner === id),
            total,
          )}`,
      )
      .join(", ")}, undecided ${percent(
      count(({ winner }) => !winner),
      total,
    )}`,
    `sides   attacker ${percent(
      count(({ side }) => side === "attacker"),
      total,
    )}, defender ${percent(
      count(({ side }) => side === "defender"),
      total,
    )}`,
    `rounds  middle ${at(0.5)}, 80 % between ${at(0.1)} and ${at(0.9)}`,
    ...(versus
      ? [
          `budget  ${budget}: ${percent(
            count(({ ai }) => ai === "budget"),
            total,
          )}, ${versus}: ${percent(
            count(({ ai }) => ai === "versus"),
            total,
          )}`,
        ]
      : []),
    "",
    `${"unit".padEnd(26)}squads  wins  damage per battle`,
  ];
  for (const { id } of [...rules.units, ...rules.heroes]) {
    const squads = results.flatMap((result) => result.squads.filter(({ unit }) => unit === id));
    if (squads.length === 0) continue;
    const dealt = results.reduce((sum, { damage }) => sum + (damage[id] ?? 0), 0);
    const won = squads.filter((squad) => squad.won).length;
    const cells = [String(squads.length).padStart(6), percent(won, squads.length).padStart(6)];
    lines.push(`${id.padEnd(26)}${cells.join("")}${String(Math.round(dealt / squads.length)).padStart(8)}`);
  }
  return lines.join("\n");
}
