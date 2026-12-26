// AI against AI in bulk, for `npm run sim` and its tests. Battles do not depend on each other or on their order, so
// they can be shared out among threads.
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { givesUp } from "../../src/ai/battle/giveUp.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { applyBattle, legalBattleCommands } from "../../src/core/battle/apply.ts";
import { battleGame } from "../../src/core/battle/fromStory.ts";
import { drawnFrom, LUCK } from "../../src/core/battle/luck.ts";
import { findSquad, isStanding, startBattle } from "../../src/core/battle/state.ts";
import { distance } from "../../src/core/hex.ts";
import { readMap } from "../../src/core/map.ts";
import { createRng, nextRandom, seedRng } from "../../src/core/rng.ts";
import { moveCostOf } from "../../src/core/rules.ts";

// Columns at the edge of the map where a side can stand at the start
const ZONE = 3;
// Longer battles count as undecided
export const MAX_ROUNDS = 30;

// The two factions that fight each other. Neutral ones have no armies of their own, only guards
export const sidesOf = (rules, sides) => {
  const factions = rules.factions.filter(({ id, neutral }) => (sides ? sides.includes(id) : !neutral));
  if (factions.length < 2) throw new Error(`these are not two factions of the story: ${sides}`);
  return factions.slice(0, 2).map(({ id }) => id);
};

// 1 for whoever nobody becomes, one more for each step from there
export function tierOf(rules, id) {
  const before = rules.units.find(({ evolves }) => evolves?.to.includes(id));
  return before ? tierOf(rules, before.id) + 1 : 1;
}

// Units of a faction carry its id in front ("harbour.guard"); those without a dot belong to everyone
const unitsOf = (rules, faction, tier) =>
  rules.units
    .filter(({ id }) => !id.includes(".") || id.startsWith(`${faction}.`))
    .filter(({ id }) => !tier || tierOf(rules, id) === tier)
    .map(({ id }) => id);

// Maps made for one lesson would distort the balance
const openMaps = ({ maps, battles = [] }) => {
  const lessons = new Set(battles.filter(({ practice, puzzle }) => practice || puzzle).map(({ map }) => map));
  return maps.filter(({ id }) => !lessons.has(id));
};

// All maps equally often: ground that suits one faction must not count more by chance
function mapOf(rules, { index, versus, map }) {
  const maps = openMaps(rules).filter(({ id }) => !map || id === map);
  if (maps.length === 0) throw new Error(`no open map "${map}"`);
  return maps[Math.floor(index / (versus ? 4 : 2)) % maps.length];
}

// The pack with other values, to try them without touching it: "league.whaler.attack=10",
// "league.gunner.abilities.0.attack=8", "shallows.moveCost=2"
export function withValues(rules, changes) {
  const copy = structuredClone(rules);
  for (const change of changes) {
    const [path, value] = change.split("=");
    const def = [...copy.units, ...copy.heroes, ...copy.spells, ...copy.terrain].find(({ id }) =>
      path.startsWith(`${id}.`),
    );
    const keys = def ? path.slice(def.id.length + 1).split(".") : [];
    const last = keys.pop();
    const target = keys.reduce((part, key) => part?.[key], def);
    // Only what is there already: a typing error would otherwise measure nothing
    if (typeof target?.[last] !== "number" || !/^-?\d+$/.test(value ?? ""))
      throw new Error(`cannot set "${change}"`);
    target[last] = Number(value);
  }
  return copy;
}

// Battle number `index`. Two in a row are the same armies on the same places, only attacker and defender swap:
// neither the map nor the first turn then favours a faction. With `versus` it is four in a row: the AIs swap as well.
export function simBattle(rules, { seed, index, squads, versus, map: only, sides, tier }) {
  const rng = createRng(seedRng(seed + Math.floor(index / (versus ? 4 : 2)), "sim"));
  const [one, two] = sidesOf(rules, sides);
  const map = readMap(mapOf(rules, { index, versus, map: only }));
  const heroes = [one, two].map((faction) => rules.heroes.filter((hero) => hero.faction === faction));
  const armies = new Map(
    [one, two].map((faction, position) => {
      const units = unitsOf(rules, faction, tier);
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
export function playSim(rules, { budget, versus, luck = LUCK, ...options }) {
  let battle = { ...simBattle(rules, { ...options, versus }), luck };
  // Numbers of its own, so that the AI makes the same mistakes with and without luck
  const dice = drawnFrom(createRng(seedRng(options.seed + options.index, "luck")));
  // The faction whose AI thinks with the budget `versus`, if there is one
  const other = versus ? sidesOf(rules, options.sides)[Math.floor(options.index / 2) % 2] : null;
  let random = seedRng(options.seed + options.index, "play");
  const skillNow = ({ sides, squads, active }) =>
    sides[squads.find(({ id }) => id === active).side] === other ? skillOf(versus) : skillOf(budget);
  const damage = {};
  const poisoners = {};
  while (!battle.winner && battle.round <= MAX_ROUNDS) {
    const command = givesUp(rules, battle)
      ? { type: "retreat", squad: battle.active }
      : chooseBattleCommand(rules, battle, skillNow(battle), random);
    const result = applyBattle(rules, battle, command, dice);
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
    map: mapOf(rules, { ...options, versus }).id,
    winner: battle.winner && battle.sides[battle.winner],
    side: battle.winner,
    ai: battle.winner && (battle.sides[battle.winner] === other ? "versus" : "budget"),
    rounds: Math.min(battle.round, MAX_ROUNDS),
    squads: battle.squads.map(({ unit, side }) => ({ unit, won: side === battle.winner })),
    damage,
  };
}

// Someone who has not learned anything yet: hits whoever is in reach, otherwise runs at the nearest enemy
export function rashCommand(rules, battle) {
  const legal = legalBattleCommands(rules, battle);
  const attack = legal.find(({ type }) => type === "attack");
  if (attack) return attack;
  const { side } = findSquad(battle, battle.active);
  const enemies = battle.squads.filter((squad) => squad.side !== side && isStanding(squad));
  const gap = (hex) => Math.min(...enemies.map((enemy) => distance(hex, enemy.hex)));
  let nearest = {
    hex: findSquad(battle, battle.active).hex,
    command: { type: "endTurn", squad: battle.active },
  };
  for (const command of legal) {
    if (command.type === "moveSquad" && gap(command.to) < gap(nearest.hex))
      nearest = { hex: command.to, command };
  }
  return nearest.command;
}

// How the attacker, the side of the player, does in a practice battle against the AI at `level`. `player`: "rash",
// or a level for someone who plays well.
export function playPractice(rules, def, { player, level, seed, luck = LUCK }) {
  const game = battleGame(rules, def, { controllers: {}, difficulty: level, seed });
  let battle = { ...game.battle, luck };
  const dice = drawnFrom(createRng(seedRng(seed, "luck")));
  let random = seedRng(seed, "practice");
  while (!battle.winner && battle.round <= MAX_ROUNDS) {
    const own = findSquad(battle, battle.active).side === "attacker";
    // As in the game: the AI gives up, the player does not
    const command =
      !own && givesUp(rules, battle)
        ? { type: "retreat", squad: battle.active }
        : own && player === "rash"
          ? rashCommand(rules, battle)
          : chooseBattleCommand(rules, battle, skillOf(own ? player : level), random);
    random = nextRandom(random);
    const result = applyBattle(rules, battle, command, dice);
    if (!result.ok) throw new Error(`a rule was broken: ${result.reason}`);
    battle = result.battle;
  }
  return { won: battle.winner === "attacker", rounds: Math.min(battle.round, MAX_ROUNDS) };
}

// Every practice battle at two levels, played rashly and well, `battles` times each: independent jobs for the threads
export function practiceJobs(rules, { battles, seed, luck }) {
  return rules.battles
    .filter(({ practice }) => practice)
    .flatMap(({ id }) =>
      ["easy", "normal"].flatMap((level) =>
        ["rash", "hard"].flatMap((player) =>
          Array.from({ length: battles }, (_, index) => ({ id, level, player, luck, seed: seed + index })),
        ),
      ),
    );
}

// One line per battle and level: the lesson matters if playing well wins much more often than rushing in
export function practiceText(jobs, results) {
  const groups = Map.groupBy(
    jobs.map((job, index) => ({ ...job, ...results[index] })),
    ({ id, level }) => `${id.padEnd(16)}${level.padEnd(8)}`,
  );
  const lines = [`${"battle".padEnd(16)}${"level".padEnd(8)}  rash  good  rounds (good)`];
  for (const [name, group] of groups) {
    const [rash, good] = ["rash", "hard"].map((player) => group.filter((result) => result.player === player));
    const share = (list) =>
      `${Math.round((100 * list.filter(({ won }) => won).length) / list.length)} %`.padStart(6);
    const rounds = good.map((result) => result.rounds).sort((a, b) => a - b);
    lines.push(`${name}${share(rash)}${share(good)}  ${rounds[Math.floor(rounds.length / 2)]}`);
  }
  return lines.join("\n");
}

// The results as text: few lines, the rest is one line per unit
export function simText(rules, results, { budget, versus, sides } = {}) {
  const percent = (part, whole) => (whole === 0 ? "–" : `${Math.round((100 * part) / whole)} %`);
  const count = (test) => results.filter(test).length;
  const total = results.length;
  const winsOn = (list) =>
    sidesOf(rules, sides)
      .map((id) => `${id} ${percent(list.filter(({ winner }) => winner === id).length, list.length)}`)
      .join(", ");
  const byMap = Map.groupBy(results, ({ map }) => map);
  const rounds = results.map((result) => result.rounds).sort((a, b) => a - b);
  const at = (share) => rounds[Math.min(total - 1, Math.floor(total * share))];
  const lines = [
    `${total} battles`,
    `wins    ${winsOn(results)}, undecided ${percent(
      count(({ winner }) => !winner),
      total,
    )}`,
    ...(byMap.size > 1 ? [...byMap].map(([map, list]) => `  ${map}: ${winsOn(list)}`) : []),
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
