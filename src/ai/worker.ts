// The AI in a thread of its own, so that the interface never freezes (ARCHITECTURE §6). One worker for one game:
// the rules come first, then one question at a time.
import type { Side } from "../core/battle/state.ts";
import type { Command } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import type { PlayerView } from "../core/visibility.ts";
import { type PastTurn, reportOn, type TurningPoint } from "./battle/report.ts";
import { adviseBattle, playBattle } from "./battle/skill.ts";
import { type Trial, tryOut } from "./battle/tryOut.ts";
import { playWorld } from "./strategy/play.ts";

export type AiRequest =
  | { readonly type: "rules"; readonly rules: Rules }
  | { readonly type: "choose"; readonly view: PlayerView; readonly standIn: boolean }
  | { readonly type: "advise"; readonly view: PlayerView }
  | { readonly type: "tryOut"; readonly view: PlayerView; readonly side: Side; readonly nth: number }
  | { readonly type: "report"; readonly turns: readonly PastTurn[]; readonly side: Side };

// This layer is compiled without the DOM library, so it names the little it needs
declare const self: {
  onmessage: ((event: { readonly data: AiRequest }) => void) | null;
  postMessage(answer: Command | readonly Command[] | readonly TurningPoint[] | Trial): void;
};

let rules: Rules | null = null;

// An exception ends up in `onerror` of whoever started the worker
self.onmessage = ({ data }) => {
  if (data.type === "rules") {
    rules = data.rules;
    return;
  }
  if (!rules) throw new Error("The AI was asked without rules");
  if (data.type === "report") {
    self.postMessage(reportOn(rules, data.turns, data.side));
    return;
  }
  const { view } = data;
  if (data.type === "tryOut") {
    self.postMessage(tryOut(rules, view, data.side, data.nth));
    return;
  }
  // A battle ends with its winner, whatever goes on around it
  const alone = { ...view, world: null };
  if (data.type === "advise") self.postMessage(adviseBattle(rules, alone));
  else if (view.battle && !view.battle.winner) self.postMessage(playBattle(rules, alone));
  else self.postMessage(playWorld(rules, view, data.standIn));
};
