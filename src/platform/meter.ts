// Measures how the game runs on this device, for whoever tries it on a phone (ARCHITECTURE §12).

export type Reading = {
  /** Pictures per second, on average over the last seconds. */
  readonly rate: number;
  /** The worst second of the last half minute. */
  readonly lowest: number;
  /** Milliseconds of the last answer of the AI, and of the slowest one. Null: it has not been asked yet. */
  readonly ai: { readonly last: number; readonly most: number } | null;
  /** Bytes in the storage of this address. Null where the browser does not tell. */
  readonly stored: number | null;
  /** Whether the browser has promised not to delete it by itself. */
  readonly kept: boolean;
  /** Bytes of the running program, only in Chrome. */
  readonly memory: number | null;
};

const SECOND = 1000;
const AVERAGE = 5;
const WORST = 30;
/** After such a gap the page was in the background, and that says nothing about the game. */
const PAUSE = 1000;

/** Counts pictures second by second. `at` is in milliseconds. */
export function createCounter() {
  let seconds: number[] = [];
  let [began, count, last] = [-1, 0, -1];
  return {
    frame(at: number): void {
      if (last < 0 || at - last > PAUSE) [began, count] = [at, 0];
      last = at;
      if (at - began >= SECOND) {
        seconds = [...seconds, Math.round((count * SECOND) / (at - began))].slice(-WORST);
        [began, count] = [at, 0];
      }
      count++;
    },
    rates(): { readonly rate: number; readonly lowest: number } {
      const recent = seconds.slice(-AVERAGE);
      const sum = recent.reduce((all, one) => all + one, 0);
      return { rate: Math.round(sum / Math.max(1, recent.length)), lowest: Math.min(...seconds, Infinity) };
    },
  };
}

/** Tells a reading every second. Returns the function that ends it. */
export function startMeter(onReading: (reading: Reading) => void): () => void {
  const counter = createCounter();
  let next = 0;
  const count = (at: number) => {
    counter.frame(at);
    next = requestAnimationFrame(count);
  };
  next = requestAnimationFrame(count);

  let ai: Reading["ai"] = null;
  // Whoever asks the AI measures it, see `workerAi`
  const observer = new PerformanceObserver((list) => {
    for (const { duration } of list.getEntriesByName("ai")) {
      const last = Math.round(duration);
      ai = { last, most: Math.max(last, ai?.most ?? 0) };
    }
  });
  observer.observe({ type: "measure" });

  const timer = setInterval(async () => {
    const [estimate, kept] = await Promise.all([
      navigator.storage?.estimate?.().catch(() => null),
      navigator.storage?.persisted?.().catch(() => false),
    ]);
    const { memory } = performance as { readonly memory?: { readonly usedJSHeapSize: number } };
    const { rate, lowest } = counter.rates();
    if (lowest === Infinity) return;
    onReading({
      ...{ rate, lowest, ai, kept: kept ?? false },
      stored: estimate?.usage ?? null,
      memory: memory?.usedJSHeapSize ?? null,
    });
  }, SECOND);
  return () => {
    cancelAnimationFrame(next);
    observer.disconnect();
    clearInterval(timer);
  };
}
