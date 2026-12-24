// Spreads independent jobs over all cores. Each thread takes the next job when it is done: with fixed shares, everyone
// would wait for the slowest core.
import { availableParallelism } from "node:os";
import { parentPort, Worker, workerData } from "node:worker_threads";

// `url`: the script itself, which calls `workOn` when it is not the main thread. Results come in the order of the jobs
export async function inThreads(url, data, total, threads = availableParallelism()) {
  const results = [];
  const next = new Int32Array(new SharedArrayBuffer(4));
  const one = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(url), { workerData: { ...data, total, next } });
      worker.on("message", ({ index, result }) => {
        results[index] = result;
      });
      worker.on("error", reject);
      worker.on("exit", resolve);
    });
  await Promise.all(Array.from({ length: Math.min(threads, total) }, one));
  return results;
}

export function workOn(play) {
  const { next, total } = workerData;
  for (let index = Atomics.add(next, 0, 1); index < total; index = Atomics.add(next, 0, 1)) {
    parentPort.postMessage({ index, result: play(index) });
  }
}
