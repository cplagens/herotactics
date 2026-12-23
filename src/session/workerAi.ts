// The AI for a local session, thinking in a worker (ARCHITECTURE §6).
import type { PastTurn, TurningPoint } from "../ai/battle/report.ts";
import type { Trial } from "../ai/battle/tryOut.ts";
import type { AiRequest } from "../ai/worker.ts";
import type { Side } from "../core/battle/state.ts";
import type { BattleCommand, Command } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import type { PlayerView } from "../core/visibility.ts";
import type { ChooseCommand } from "./local.ts";

export type WorkerAi = {
  readonly choose: ChooseCommand;
  /** What the strongest AI would do with this turn, for a player who asks. */
  readonly advise: (view: PlayerView) => Promise<readonly BattleCommand[]>;
  /** How the battle could end if the AI plays it for both. Another `nth`, other luck. */
  readonly tryOut: (view: PlayerView, side: Side, nth: number) => Promise<Trial>;
  /** The turns that decided a battle, seen from one side. */
  readonly report: (turns: readonly PastTurn[], side: Side) => Promise<readonly TurningPoint[]>;
  readonly close: () => void;
};

export function workerAi(rules: Rules): WorkerAi {
  const worker = new Worker(new URL("../ai/worker.ts", import.meta.url), { type: "module" });
  const post = (request: AiRequest) => worker.postMessage(request);
  // Also when the worker breaks before the first question: that question must not wait forever
  let broken: Error | null = null;
  let refuse = (_error: Error) => {};
  worker.onerror = ({ message }) => {
    broken = new Error(`The AI failed: ${message || "its worker did not start"}`);
    refuse(broken);
  };
  post({ type: "rules", rules });
  // One question at a time, so answers need no number: a player can ask for advice and play on without waiting for it
  let last: Promise<unknown> = Promise.resolve();
  const ask = <Answer>(request: AiRequest): Promise<Answer> => {
    const answer = last.then(
      () =>
        new Promise<Answer>((resolve, reject) => {
          if (broken) return reject(broken);
          refuse = reject;
          const start = performance.now();
          worker.onmessage = ({ data }: MessageEvent<Answer>) => {
            // For the readings on the screen (platform/meter.ts), if they are switched on
            performance.measure("ai", { start });
            performance.clearMeasures("ai");
            resolve(data);
          };
          post(request);
        }),
    );
    last = answer.catch(() => {});
    return answer;
  };
  return {
    choose: (view, _faction, standIn = false) => ask<Command>({ type: "choose", view, standIn }),
    advise: (view) => ask<readonly BattleCommand[]>({ type: "advise", view }),
    tryOut: (view, side, nth) => ask<Trial>({ type: "tryOut", view, side, nth }),
    // Only what it reads: the events would have to be copied for nothing
    report: (turns, side) =>
      ask<readonly TurningPoint[]>({
        type: "report",
        turns: turns.map(({ before, after }) => ({ before, after })),
        side,
      }),
    close: () => worker.terminate(),
  };
}
