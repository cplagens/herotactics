// Battles as text: board, order, events, and commands in a short form. For `npm run battle` and its tests.
import { playBattle } from "../../src/ai/battle/skill.ts";
import { activeFaction, apply } from "../../src/core/apply.ts";
import { turnQueue } from "../../src/core/battle/order.ts";
import { findSquad, isStanding } from "../../src/core/battle/state.ts";
import { fromOffset, hexKey } from "../../src/core/hex.ts";
import { heroDef, unitDef } from "../../src/core/rules.ts";
import { viewFor } from "../../src/core/visibility.ts";

const CELL = 8;

// Column and row as in the map of a story: the inverse of fromOffset
const place = ({ q, r }) => `${q + Math.floor(r / 2)},${r}`;

// Step of the active squad: "1,2" = move to column 1, row 2 · "d1" = attack d1 · "end" = end the turn, or defend · "wait" · "retreat"
// "pull@3,2" = use this ability on column 3, row 2 · "magnet@3,2" = cast this spell, without the part before the dot
export function readStep(rules, battle, step) {
  const squad = battle.active;
  if (step === "end") return { type: "endTurn", squad };
  if (step === "wait" || step === "retreat") return { type: step, squad };
  const to = /^(\d+),(\d+)$/.exec(step);
  if (to) return { type: "moveSquad", squad, to: fromOffset(Number(to[1]), Number(to[2])) };
  // "kick@3,2" = kick or shoot at what stands there
  const kick = /^kick@(\d+),(\d+)$/.exec(step);
  if (kick) return { type: "hitObstacle", squad, target: fromOffset(Number(kick[1]), Number(kick[2])) };
  const use = /^([\w-]+)@(\d+),(\d+)$/.exec(step);
  if (use) {
    // -1 = the unit does not have it: the rules refuse that themselves
    const { unit } = findSquad(battle, squad);
    const { abilities = [] } = unitDef(rules, unit);
    const target = fromOffset(Number(use[2]), Number(use[3]));
    const spell = heroDef(rules, unit)?.spells.find((id) => id.split(".").at(-1) === use[1]);
    if (spell) return { type: "castSpell", squad, spell, target };
    const ability = abilities.findIndex((entry) => entry.use === use[1]);
    return { type: "useAbility", squad, ability, target };
  }
  if (findSquad(battle, step)) return { type: "attack", squad, target: step };
  throw new Error(
    `cannot read step "${step}": use "column,row", "ability@column,row", "spell@column,row", a squad id, "end", "wait" or "retreat"`,
  );
}

// Lets the AI play both sides for `turns` turns: the steps it takes, in the short form
export function aiSteps(rules, start, turns) {
  let state = start;
  const steps = [];
  for (let ended = 0; ended < turns && !state.battle.winner; ) {
    const command = playBattle(rules, viewFor(rules, state, activeFaction(state)));
    steps.push(writeStep(rules, state.battle, command));
    state = apply(rules, state, command).state;
    if (command.type !== "moveSquad") ended++;
  }
  return steps.join(" ");
}

// The inverse of readStep
function writeStep(rules, battle, command) {
  switch (command.type) {
    case "moveSquad":
      return place(command.to);
    case "attack":
      return command.target;
    case "useAbility": {
      const { unit } = findSquad(battle, command.squad);
      return `${unitDef(rules, unit).abilities[command.ability].use}@${place(command.target)}`;
    }
    case "hitObstacle":
      return `kick@${place(command.target)}`;
    case "castSpell":
      return `${command.spell.split(".").at(-1)}@${place(command.target)}`;
    case "wait":
    case "retreat":
      return command.type;
    default:
      return "end";
  }
}

// Runs the steps, at most `turns` turns, and returns the last state and one line per event.
export function runSteps(rules, start, steps, turns = Infinity) {
  let state = start;
  let ended = 0;
  const lines = [];
  for (const step of steps.split(/\s+/).filter(Boolean)) {
    if (ended >= turns) break;
    const { active } = state.battle;
    const command = readStep(rules, state.battle, step);
    const result = apply(rules, state, command);
    if (!result.ok) throw new Error(`${active} "${step}": ${result.reason}`);
    if (command.type === "endTurn") lines.push(`${active} ends its turn`);
    lines.push(...result.events.map(eventText));
    state = result.state;
    if (command.type !== "moveSquad") ended++;
  }
  return { state, lines };
}

export function eventText(event) {
  switch (event.type) {
    case "squadMoved":
      return `${event.squad} moves ${event.path.map(place).join(" > ")}`;
    case "squadHit": {
      const verb = event.counter ? "strikes back at" : "hits";
      return `${event.squad} ${verb} ${event.target}: ${lossText(event)}`;
    }
    case "spellCast":
      return `${event.squad} casts ${event.spell} at ${place(event.target)}: ${event.power} power left`;
    case "squadShoved":
      return `${event.squad} shoves ${event.target} ${event.path.map(place).join(" > ")}`;
    case "squadFell":
      if (event.deep) return `${event.squad} falls into the chasm`;
      return `${event.squad} falls: ${lossText(event)}`;
    case "terrainChanged":
      return `${event.squad} changes ${place(event.hex)}: ${event.from} > ${event.to}`;
    case "groundGave":
      return `the ground gives way under ${event.squad} on ${place(event.hex)}: ${event.from} > ${event.to}`;
    case "barrierRaised":
      return `${event.squad} bars ${event.hexes.map(place).join(" ")} until round ${event.until}`;
    case "barriersFell":
      return `barriers end: ${event.hexes.map(place).join(" ")}`;
    case "squadShielded":
      return `${event.squad} shields ${event.target}: ${event.shield}`;
    case "squadHealed":
      return `${event.squad} heals ${event.target}: +${event.amount}, ${event.health} left`;
    case "squadPoisoned":
      return `${event.squad} poisons ${event.target}: ${event.damage} for ${event.turns} turns`;
    case "squadPassed":
      return `${event.squad} passes the gate ${place(event.from)} > ${place(event.to)}`;
    case "areaStruck":
      return `${event.squad} strikes the area around ${place(event.target)}`;
    case "obstacleRolled":
      return `${event.squad} kicks ${event.obstacle} ${event.path.map(place).join(" > ")}${event.lost ? " (lost)" : ""}`;
    case "obstacleBurst":
      return `${event.obstacle} on ${place(event.hex)} goes off`;
    case "leverPulled":
      return `${event.squad} pulls ${event.obstacle}: ${event.changed.map(({ hex, to }) => `${place(hex)} > ${to}`).join(", ")}`;
    case "waveCame":
      return `wave ${event.number}: ${event.squads.map(({ id, unit, hex }) => `${id} ${unit} at ${place(hex)}`).join(", ")}`;
    case "orderGiven":
      return `${event.squad} gives the order${event.ready.length ? `, ready: ${event.ready.join(" ")}` : ""}`;
    case "lootTaken":
      return `${event.squad} opens ${event.obstacle} on ${place(event.hex)}: ${JSON.stringify(event.loot)}`;
    case "captiveFreed":
      return `${event.squad} frees ${event.freed.unit} from ${event.obstacle} on ${place(event.hex)}`;
    case "engineFired":
      return `${event.squad} fires ${event.obstacle} on ${place(event.hex)}: ${event.hexes.map(place).join(" > ")}`;
    case "groundBroke":
      return `the ground breaks around ${event.squad}: ${event.hexes.map(place).join(" ")} > ${event.to ?? "fire"}`;
    case "obstacleBroken":
      return `${event.obstacle} on ${place(event.hex)} ${event.burnt ? "burns down" : "breaks"}`;
    case "fireSpread":
      return `fire until round ${event.until}: ${event.hexes.map(place).join(" ")}`;
    case "groundGrew":
      return `overgrown: ${event.changed.map(({ hex, to }) => `${place(hex)} > ${to}`).join(", ")}`;
    case "groundBurnt":
      return `burns down to ${event.to}: ${event.hexes.map(place).join(" ")}`;
    case "firesOut":
      return `fire is out: ${event.hexes.map(place).join(" ")}`;
    case "ringClosed":
      return `the edge turns into ${event.to}: ${event.hexes.length} hexes`;
    case "reservesCame":
      return `reserves for ${event.side}: ${event.squads.map(({ id, unit, hex }) => `${id} ${unit} at ${place(hex)}`).join(", ")}`;
    case "mistMoved":
      return event.sight === null ? "the mist lifts" : `mist: ${event.sight} hexes of sight`;
    case "windBlew":
      return `the wind blows: way ${event.to}`;
    case "pointWon":
      return `${event.side} holds the circle: ${event.points} of ${event.needed}`;
    case "squadHarmed":
      return `${event.squad} is hurt by ${event.terrain ?? "fire"}: ${lossText(event)}`;
    case "boonTaken":
      return `${event.squad} takes ${event.boon}`;
    case "squadCarried":
      return `${event.squad} is carried along: ${event.path.map(place).join(" > ")}`;
    case "squadCrashed":
      return `${event.squad} crashes into ${event.obstacle} on ${place(event.hex)}: ${lossText(event)}`;
    case "trapSet":
      return `${event.squad} sets a trap on ${place(event.hex)}: ${event.harm}`;
    case "trapSprung":
      return `${event.squad} is caught in a trap on ${place(event.hex)}: ${lossText(event)}`;
    case "poisonHurt":
      return `${event.squad} suffers from poison: ${lossText(event)}`;
    case "squadRouted":
      return `${event.squad} is routed`;
    case "squadWaited":
      return `${event.squad} waits`;
    case "squadDefended":
      return `${event.squad} defends`;
    case "sideRetreated":
      return `${event.side} retreats, ${event.squad} pays: ${lossText(event)}`;
    case "roundStarted":
      return `== round ${event.round} ==`;
    case "turnStarted":
      return `-- ${event.squad}`;
    case "battleEnded":
      return `== ${event.winner} wins ==`;
    default:
      // A new event without a text here must still show up
      return JSON.stringify(event);
  }
}

function lossText({ damage, absorbed, health }) {
  return `-${damage}${absorbed ? ` (shield ${absorbed})` : ""}, ${health} left`;
}

// Order, board, legend and squads. Every second row is shifted by half a cell, as on the screen.
export function battleText(rules, battle) {
  const letters = terrainLetters(rules.terrain.map(({ id }) => id));
  const standing = new Map(battle.squads.filter(isStanding).map((squad) => [place(squad.hex), squad]));
  const rows = [];
  let columns = 0;
  for (const { hex, terrain, height } of Object.values(battle.board)) {
    const [column, row] = place(hex).split(",").map(Number);
    const squad = standing.get(place(hex));
    // Which side keeps the other out: [ the attacker, ] the defender
    const barrier = { attacker: "[", defender: "]" }[battle.barriers[hexKey(hex)]?.side] ?? "";
    const obstacle = battle.obstacles[hexKey(hex)];
    const circle = battle.goal?.hexes.includes(hexKey(hex)) ? "o" : "";
    const fire = battle.fires[hexKey(hex)] ? "!" : "";
    // Of which side: v the attacker, w the defender
    const trap = { attacker: "v", defender: "w" }[battle.traps[hexKey(hex)]?.side] ?? "";
    const mark = squad && squad.id === battle.active && !battle.winner ? "*" : ":";
    rows[row] ??= [];
    rows[row][column] =
      `${letters.get(terrain)}${height}${circle}${fire}${barrier}${trap}${squad ? mark + squad.id : ""}${obstacle ? `#${obstacle.slice(0, 4)}` : ""}`;
    columns = Math.max(columns, column + 1);
  }
  const cells = (list) => Array.from(list, (cell) => (cell ?? "").padEnd(CELL)).join("");
  const board = Array.from(rows, (row = [], index) => {
    const shift = index % 2 ? " ".repeat(CELL / 2) : "";
    return `${String(index).padStart(2)}  ${shift}${cells(row)}`;
  });

  const { current, next } = turnQueue(rules, battle);
  const ids = (squads) => squads.map(({ id }) => id).join(" ");
  const order = battle.winner ? `${battle.winner} has won` : `order ${ids(current)} | next ${ids(next)}`;
  return [
    `round ${battle.round}, ${order}`,
    `    ${cells(Array.from({ length: columns }, (_, column) => String(column)))}`,
    ...board,
    `    ${[...letters].map(([id, letter]) => `${letter} ${id}`).join(", ")}; digit = height, * = active, [ ] = barrier of attacker, defender, v w = traps of them, ! = fire, o = circle, # = obstacle`,
    ...battle.squads.map((squad) => squadText(rules, battle, squad)),
  ]
    .map((line) => line.trimEnd())
    .join("\n");
}

function squadText(rules, battle, squad) {
  const { health } = unitDef(rules, squad.unit);
  const notes = isStanding(squad)
    ? [
        `at ${place(squad.hex)}`,
        squad.id === battle.active && battle.moved && "moved",
        squad.acted && "acted",
        squad.countered && "countered",
        squad.power > 0 && `power ${squad.power}`,
        squad.shield > 0 && `shield ${squad.shield}`,
        squad.reload.some(Boolean) && `reload ${squad.reload.join("/")}`,
        squad.poison && `poison ${squad.poison.damage} for ${squad.poison.turns}`,
      ]
    : ["routed"];
  const parts = [squad.id, squad.unit, battle.sides[squad.side], `${squad.health}/${health}`];
  return `${parts.join(" ")} ${notes.filter(Boolean).join(", ")}`;
}

// First letter of the id that is still free, so that two terrains never look the same
function terrainLetters(ids) {
  const letters = new Map();
  const used = new Set();
  for (const id of ids) {
    const letter =
      [...id, ...id.toUpperCase(), ..."?!$%&+=~"].find((c) => /\S/.test(c) && !used.has(c)) ?? "?";
    used.add(letter);
    letters.set(id, letter);
  }
  return letters;
}
