// The only way to change a game (ARCHITECTURE §5). The input stays as it is, so earlier states can be kept.
import { applyBattle, legalBattleCommands } from "./battle/apply.ts";
import { drawnFrom } from "./battle/luck.ts";
import { findSquad } from "./battle/state.ts";
import { type Command, type GameEvent, isWorldCommand, type Result } from "./commands.ts";
import { createRng, nextRandom } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { FactionId, GameState } from "./state.ts";
import { applyWorld, legalWorldCommands } from "./world/apply.ts";
import { clashBattle, settle } from "./world/clash.ts";
import { shareOf } from "./world/economy.ts";
import { everyoneLooks } from "./world/sight.ts";
import { also, judge } from "./world/victory.ts";

/** Checks the rules, not who sent the command: that is up to the session, which knows the players. */
export function apply(rules: Rules, state: GameState, command: Command): Result {
  const random = nextRandom(state.random);
  if (isWorldCommand(command)) {
    if (!state.world) return { ok: false, reason: "noWorld" };
    if (command.type === "closeBattle") {
      if (!state.battle) return { ok: false, reason: "noBattle" };
      if (!state.battle.winner) return { ok: false, reason: "battleRuns" };
      const settled = settle(rules, state.world, state.battle);
      const { world, events } = also(settled, judge(settled.world));
      return {
        ok: true,
        state: { ...state, random, world: everyoneLooks(rules, world), battle: null },
        events,
      };
    }
    if (state.battle) return { ok: false, reason: "battleRuns" };
    if (state.world.winner) return { ok: false, reason: "gameOver" };
    const result = applyWorld(rules, state.world, command, createRng(state.random), (faction) =>
      shareOf(state, faction),
    );
    if (!result.ok) return result;
    const { world: judged, events } = also(result, judge(result.world));
    const world = everyoneLooks(rules, judged);
    const battle = world.clash && clashBattle(rules, world);
    return { ok: true, state: { ...state, random, world, battle }, events };
  }
  if (!state.battle) return { ok: false, reason: "noBattle" };
  const result = applyBattle(rules, state.battle, command, drawnFrom(createRng(state.random)));
  if (!result.ok) return result;
  return { ok: true, state: { ...state, random, battle: result.battle }, events: result.events };
}

const HARMLESS: ReadonlySet<GameEvent["type"]> = new Set([
  "squadMoved",
  "squadPassed",
  "outpostTaken",
  "buildingBegun",
  "squadRecruited",
  "squadDismissed",
  "squadHandedOver",
  "skillLearned",
  "squadEvolved",
  "experienceGained",
  // The other one has not heard of it yet
  "treatyOffered",
  "tributePaid",
  "traded",
]);

/**
 * Whether a command with these events may be taken back (GAME_DESIGN §7): nobody has learned anything from it and
 * nobody was hurt. Names what is harmless, so that a new event counts as a revelation until someone decides.
 */
export function revealsNothing(events: readonly GameEvent[]): boolean {
  return events.every((event) => HARMLESS.has(event.type) || ("revealed" in event && !event.revealed));
}

/** Whose command the game waits for, null when there is nothing to do. A decided battle waits for whoever began it. */
export function activeFaction({ battle, world }: GameState): FactionId | null {
  const active = battle && !battle.winner && findSquad(battle, battle.active);
  if (active) return battle.sides[active.side];
  return world && !world.winner ? world.turn : null;
}

/** Everything `actor` can do now, empty while it is someone else's turn. */
export function legalCommands(rules: Rules, state: GameState, actor: FactionId): Command[] {
  if (activeFaction(state) !== actor) return [];
  if (state.world && state.battle?.winner) return [{ type: "closeBattle" }];
  if (state.battle) return legalBattleCommands(rules, state.battle);
  return state.world ? legalWorldCommands(rules, state.world) : [];
}
