// Tries everything in a puzzle (GAME_DESIGN §6): there is no luck and no turn of the enemy, so what is found is certain.
import { chooseBattleCommand } from "../../src/ai/battle/choose.ts";
import { SKILLS } from "../../src/ai/battle/skill.ts";
import { applyBattle, legalBattleCommands } from "../../src/core/battle/apply.ts";
import { battleGame } from "../../src/core/battle/fromStory.ts";
import { fromOffset, hexKey, neighbours, toOffset } from "../../src/core/hex.ts";
import { readMap } from "../../src/core/map.ts";
import { createRng, seedRng } from "../../src/core/rng.ts";

export const startOf = (rules, def) =>
  battleGame(rules, def, { controllers: {}, difficulty: "normal", seed: 0 }).battle;

const standing = ({ health }) => health > 0;

// `lines`: ways to win, and two that lead to the same state count once from there on. `idle`: a way that leaves somebody without a
// turn. `first`: of all ends of the first turn those from which it can still be won. Null: not done after `most` states.
// `busy`: only turns in which something happens. Much faster, and misses what needs somebody just to stand in the way
export function solve(rules, start, { most = Number.POSITIVE_INFINITY, busy = false } = {}) {
  const known = new Map();
  let idle = false;
  const keyOf = ({ squads, active, moved, board, obstacles, fires, traps }) =>
    JSON.stringify([
      ...[active, moved, board === start.board ? 0 : board, obstacles === start.obstacles ? 0 : obstacles],
      ...[fires, traps],
      squads.map(({ health, hex, acted, waited, countered, shield, poison, reload }) =>
        health > 0 ? [hex.q, hex.r, health, acted, waited, countered, shield, poison, reload] : 0,
      ),
    ]);
  const own = ({ squads }) => squads.filter((one) => one.side === "attacker" && standing(one) && !one.acted);

  /** Every state that the next command can lead to, with the command. */
  const nextOf = (battle) =>
    legalBattleCommands(rules, battle)
      // Whoever is the last one and does nothing does not win
      .filter(({ type }) => type !== "retreat" && (type !== "endTurn" || (!busy && own(battle).length > 1)))
      .map((command) => {
        const result = applyBattle(rules, battle, command);
        if (!result.ok) throw new Error(`A legal command was refused: ${result.reason}`);
        return { command, battle: result.battle };
      });

  // How many ways to win there are, and the first of them
  function look(battle) {
    if (battle.winner) {
      if (battle.winner === "attacker" && own(battle).some(({ id }) => id !== battle.active)) idle = true;
      return battle.winner === "attacker" ? { lines: 1, line: [] } : { lines: 0, line: null };
    }
    const key = keyOf(battle);
    const before = known.get(key);
    if (before) return before;
    if (known.size >= most) throw new TooMuch();
    let found = { lines: 0, line: null };
    for (const { command, battle: after } of nextOf(battle)) {
      const { lines, line } = look(after);
      if (lines > 0) found = { lines: found.lines + lines, line: found.line ?? [command, ...line] };
    }
    known.set(key, found);
    return found;
  }

  try {
    const { lines, line } = look(start);
    const ends = new Map();
    const collect = (battle) => {
      for (const { battle: after } of nextOf(battle))
        if (!after.winner && after.active === start.active && after.moved) collect(after);
        else ends.set(after.winner ?? keyOf(after), look(after).lines > 0);
    };
    collect(start);
    const good = [...ends.values()].filter(Boolean).length;
    return { lines, line, idle, first: { good, all: ends.size }, states: known.size };
  } catch (error) {
    if (error instanceof TooMuch) return null;
    throw error;
  }
}

class TooMuch extends Error {}

/** What happens in every battle, and says nothing about a puzzle. */
const USUAL = new Set([
  ...["turnStarted", "roundStarted", "squadMoved", "squadHit", "squadRouted", "squadDefended", "squadWaited"],
  "battleEnded",
]);

/** Everything about a puzzle, or null if it is too much. `share`: percent of the first turns that are right. */
export function judge(rules, def, options) {
  const start = startOf(rules, def);
  const found = solve(rules, start, options);
  if (!found) return null;
  const uses = new Set();
  const steps = [];
  let battle = start;
  for (const command of found.line ?? []) {
    const result = applyBattle(rules, battle, command);
    battle = result.battle;
    const what = result.events.map(({ type }) => type).filter((type) => !USUAL.has(type));
    for (const type of what) uses.add(type);
    steps.push(`${stepText(command)}${what.length > 0 ? `  (${what.join(", ")})` : ""}`);
  }
  const share = Math.ceil((found.first.good * 100) / found.first.all);
  return {
    ...found,
    share,
    steps,
    uses: [...uses],
    byChance: !options?.busy && found.lines > 0 && aiWins(rules, start),
  };
}

export const judged = ({ lines, idle, share, uses, byChance }) =>
  [
    ...[lines > 0 ? `${lines} ways` : "NO WAY", `first turn ${share} %`, uses.join(" ")],
    ...(idle ? ["NOT EVERYBODY IS NEEDED"] : []),
    ...(byChance ? ["the AI wins it"] : []),
  ].join(" · ");

function stepText({ type, squad, to, target, ability }) {
  const place = (hex) => {
    if (typeof hex !== "object") return hex;
    const { column, row } = toOffset(hex);
    return `${column},${row}`;
  };
  const goal = to ?? target;
  return [squad, type, ...(ability === undefined ? [] : [ability]), ...(goal ? [place(goal)] : [])].join(" ");
}

function aiWins(rules, start) {
  let battle = start;
  while (!battle.winner) {
    const command = chooseBattleCommand(rules, battle, SKILLS.hard, seedRng(1, "game"));
    battle = applyBattle(rules, battle, command).battle;
  }
  return battle.winner === "attacker";
}

// The most that can be done to the enemies in one round, for every way of sharing it out that no other beats: health lost by each.
// Null if it is too much
function harvest(rules, start, most) {
  const seen = new Set();
  const ends = new Map();
  const foes = start.squads.filter(({ side }) => side === "defender");
  const note = ({ squads }) => {
    const lost = foes.map(({ id, health }) => health - squads.find((one) => one.id === id).health);
    if (lost.every((one) => one > 0)) ends.set(lost.join(), lost);
  };
  const look = (battle) => {
    const acting = battle.squads.some((one) => one.side === "attacker" && standing(one) && !one.acted);
    if (battle.winner || !acting) return note(battle);
    const key = JSON.stringify([battle.squads, battle.active, battle.moved, battle.obstacles, battle.fires]);
    if (seen.has(key)) return;
    if (seen.size >= most) throw new TooMuch();
    seen.add(key);
    for (const command of legalBattleCommands(rules, battle)) {
      if (command.type === "retreat" || command.type === "wait") continue;
      // Whoever has only walked has done nothing to them
      if (command.type === "endTurn" && battle.moved) continue;
      look(applyBattle(rules, battle, command).battle);
    }
  };
  try {
    look(start);
  } catch (error) {
    if (error instanceof TooMuch) return null;
    throw error;
  }
  const all = [...ends.values()];
  return all.filter(
    (one) => !all.some((other) => other !== one && other.every((lost, at) => lost >= one[at])),
  );
}

const doesSomething = ({ moveCost, cover, ...more }) => Object.keys(more).length > 1;

/** Other squads on this map, and its obstacles in other places. `pack` has only this map. */
export function candidate(rules, id, seed, most) {
  const rng = createRng(seedRng(seed, "puzzle"));
  const map = rules.maps.find((one) => one.id === id);
  const fields = [...readMap(map).values()].map(({ hex, terrain }) => ({ ...toOffset(hex), terrain }));
  const free = rng.shuffled(
    fields.filter(({ terrain }) => rules.terrain.find((one) => one.id === terrain).moveCost !== null),
  );
  const columns = Math.max(...fields.map(({ column }) => column)) + 1;
  const take = (fits) => {
    const at = free.findIndex(fits);
    const [{ column, row }] = free.splice(at, 1);
    return { column, row };
  };
  // Beside ground that does something: that is where enemies are worth looking at
  const switched = new Set((rules.obstacles ?? []).flatMap(({ lever }) => lever ?? []));
  const special = new Set(
    fields
      .filter(
        ({ terrain }) =>
          doesSomething(rules.terrain.find((one) => one.id === terrain)) || switched.has(terrain),
      )
      .map(({ column, row }) => hexKey(fromOffset(column, row))),
  );
  const near = ({ column, row }) =>
    column > 2 &&
    [fromOffset(column, row), ...neighbours(fromOffset(column, row))].some((hex) => special.has(hexKey(hex)));
  const inside = ({ column }) => column > 1 && column < columns - 1;
  const obstacles = map.obstacles.map(({ obstacle }) => ({ obstacle, ...take(inside) }));
  const [own, other] = rng.shuffled(Object.keys(rules.ladders[0].armies));
  const units = (faction) => rules.ladders[0].armies[faction].slice(0, -1);
  // Whoever can do more than strike makes a puzzle
  const able = (faction) =>
    units(faction).filter((unit) => rules.units.find((one) => one.id === unit).abilities?.length > 0);
  const side = (faction, count, squad) => ({
    faction,
    squads: Array.from({ length: count }, () =>
      squad(rng.pick(faction === own && rng.int(3) > 0 ? able(faction) : units(faction))),
    ),
  });
  const attacker = side(own, 2 + Math.min(1, rng.int(4)), (unit) => ({
    unit,
    ...take(({ column }) => column < 4),
  }));
  const defender = side(other, 2 + rng.int(2), (unit) => ({
    unit,
    ...take(rng.int(4) > 0 && free.some(near) ? near : ({ column }) => column > 2),
  }));
  const def = { id: "found", map: id, puzzle: true, attacker, defender };
  const pack = { ...rules, maps: [{ ...map, obstacles }] };
  // With just as much health as can be taken there are few ways to do it
  const lost = harvest(pack, startOf(pack, def), most) ?? [];
  if (lost.length === 0) return { def: null, pack };
  const healths = rng.pick(lost);
  const squads = defender.squads.map((squad, index) => ({ ...squad, health: healths[index] }));
  return { def: { ...def, defender: { ...defender, squads } }, pack };
}
