// The AI for a local session, thinking in a worker (ARCHITECTURE §6).
import type { AiRequest } from "../ai/worker.ts";
import type { Command } from "../core/commands.ts";
import type { Rules } from "../core/rules.ts";
import type { ChooseCommand } from "./local.ts";

export type WorkerAi = { readonly choose: ChooseCommand; readonly close: () => void };

export function workerAi(rules: Rules): WorkerAi {
  const worker = new Worker(new URL("../ai/worker.ts", import.meta.url), { type: "module" });
  const ask = (request: AiRequest) => worker.postMessage(request);
  // Also when the worker breaks before the first question: that question must not wait forever
  let broken: Error | null = null;
  let refuse = (_error: Error) => {};
  worker.onerror = ({ message }) => {
    broken = new Error(`The AI failed: ${message || "its worker did not start"}`);
    refuse(broken);
  };
  ask({ type: "rules", rules });
  return {
    // The session waits for each answer before it asks again, so answers need no number
    choose: (view) =>
      new Promise<Command>((resolve, reject) => {
        if (broken) return reject(broken);
        refuse = reject;
        worker.onmessage = ({ data }: MessageEvent<Command>) => resolve(data);
        ask({ type: "choose", view });
      }),
    close: () => worker.terminate(),
  };
}
