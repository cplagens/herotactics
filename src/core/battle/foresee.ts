// What a command would do, as far as anyone can know before the dice fall (GAME_DESIGN §6).
import type { BattleCommand, BattleEvent, RuleError } from "../commands.ts";
import { hexKey } from "../hex.ts";
import type { Rules } from "../rules.ts";
import type { GameState } from "../state.ts";
import { applyBattle } from "./apply.ts";
import type { Luck } from "./luck.ts";

const FOLLOWS: ReadonlySet<BattleEvent["type"]> = new Set(["roundStarted", "turnStarted", "waveCame"]);

/** Smallest and largest possible value. */
export type Span = readonly [number, number];

export type Foreseen = {
  /** With average luck, or one possible form of it if it does not happen then. */
  readonly event: BattleEvent;
  /** False if it depends on luck whether this happens at all. */
  readonly certain: boolean;
  /** For hits. */
  readonly span: { readonly damage: Span; readonly absorbed: Span; readonly health: Span } | null;
};

export type Foresight =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly Foreseen[] }
  | { readonly ok: false; readonly reason: RuleError };

/** `state` is the one with average luck. Does not look at the random numbers of the game. */
export function foresee(rules: Rules, state: GameState, command: BattleCommand): Foresight {
  const { battle } = state;
  if (!battle) return { ok: false, reason: "noBattle" };
  const run = (luck: Luck) => applyBattle(rules, battle, command, luck);

  let widest = 0;
  const average = run((spread) => {
    widest = Math.max(widest, spread);
    return 0;
  });
  if (!average.ok) return average;

  // Every first hit with the weakest and the strongest answer. Several hits of one blast do not influence each
  // other, so it is enough that all of them reach both ends. The strongest first: it routs the most squads.
  const runs: (readonly BattleEvent[])[] = [];
  for (let shift = widest; shift >= -widest; shift--) {
    for (const answer of widest === 0 ? [0] : [-1, 1]) {
      const result = run((spread, counter) =>
        counter ? answer * spread : Math.max(-spread, Math.min(spread, shift)),
      );
      if (result.ok) runs.push(ownEvents(result.events));
    }
  }
  return {
    ok: true,
    state: { ...state, battle: average.battle },
    events: merged(ownEvents(average.events), runs),
  };
}

/** Without what follows on its own, such as the poison of whoever acts next or more enemies: that is not the doing of the command. */
function ownEvents(events: readonly BattleEvent[]): readonly BattleEvent[] {
  const end = events.findIndex(({ type }) => FOLLOWS.has(type));
  return end < 0 ? events : events.slice(0, end);
}

function merged(average: readonly BattleEvent[], runs: readonly (readonly BattleEvent[])[]): Foreseen[] {
  const forms = new Map<string, BattleEvent[]>();
  for (const event of runs.flat()) {
    const key = keyOf(event);
    forms.set(key, [...(forms.get(key) ?? []), event]);
  }
  const usual = new Map(average.map((event) => [keyOf(event), event]));
  const events = [...forms].flatMap(([key, found]) => {
    const event = usual.get(key) ?? found[0];
    return event ? [{ event, certain: found.length === runs.length, span: spanOf(found) }] : [];
  });
  // An answer that only comes with bad luck was found after the end that comes with good luck
  const ends = ({ event }: Foreseen) => event.type === "battleEnded";
  return [...events.filter((one) => !ends(one)), ...events.filter(ends)];
}

/** The same for one event in all its forms. No command has two hits by the same squad on the same target. */
function keyOf(event: BattleEvent): string {
  switch (event.type) {
    case "squadHit":
      return `${event.type} ${event.squad} ${event.target}`;
    case "squadHealed":
    case "squadShielded":
    case "squadPoisoned":
      return `${event.type} ${event.target}`;
    case "squadFell":
    case "squadHarmed":
    case "squadCrashed":
    case "trapSprung":
    case "squadRouted":
    case "groundGave":
    case "squadPassed":
    case "squadCarried":
      return `${event.type} ${event.squad}`;
    case "obstacleBurst":
    case "obstacleBroken":
      return `${event.type} ${hexKey(event.hex)}`;
    case "fireSpread":
    case "groundBurnt":
      return `${event.type} ${event.hexes.map(hexKey).join(" ")}`;
    case "battleEnded":
      return `${event.type} ${event.winner}`;
    default:
      return event.type;
  }
}

function spanOf(forms: readonly BattleEvent[]): Foreseen["span"] {
  const hits = forms.filter((event) => event.type === "squadHit" || event.type === "squadHarmed");
  if (hits.length === 0) return null;
  const span = (values: readonly number[]): Span => [Math.min(...values), Math.max(...values)];
  return {
    damage: span(hits.map(({ damage }) => damage)),
    absorbed: span(hits.map(({ absorbed }) => absorbed)),
    health: span(hits.map(({ health }) => health)),
  };
}
