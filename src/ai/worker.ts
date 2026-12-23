// The AI in a thread of its own, so that the interface never freezes (ARCHITECTURE §6). One worker for one game:
// the rules come first, then one question at a time.
import type { Command } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import type { PlayerView } from "../core/visibility.ts";
import { chooseBattleCommand } from "./battle/choose.ts";

export type AiRequest =
  { readonly type: "rules"; readonly rules: Rules } | { readonly type: "choose"; readonly view: PlayerView };

// This layer is compiled without the DOM library, so it names the little it needs
declare const self: {
  onmessage: ((event: { readonly data: AiRequest }) => void) | null;
  postMessage(command: Command): void;
};

let rules: Rules | null = null;

// An exception ends up in `onerror` of whoever started the worker
self.onmessage = ({ data }) => {
  if (data.type === "rules") {
    rules = data.rules;
    return;
  }
  if (!rules || !data.view.battle) throw new Error("The AI was asked without rules or without a battle");
  self.postMessage(chooseBattleCommand(rules, data.view.battle));
};
