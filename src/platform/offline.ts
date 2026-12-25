// Page side of the service worker (ARCHITECTURE §8): what is there for offline play, and changing to a new version.
// Without a service worker (old browser, plain http in a local network) the game runs online only.

export type Offline = {
  /** True once the program and everything of this story are stored. `path` as in the story index. */
  readonly hasStory: (path: string) => Promise<boolean>;
  /** A new version that is being loaded, or is complete and waits. `release`: null until it has said its number. */
  readonly next: () => { readonly ready: boolean; readonly release: string | null } | null;
  /** Changes to the waiting version and reloads the page. */
  readonly update: () => void;
  /** Another tab changed the version: this page is older than the stored files. */
  readonly outdated: () => boolean;
  readonly lookForUpdate: () => void;
};

export function startOffline(onChange: () => void): Offline {
  const worker = "serviceWorker" in navigator ? navigator.serviceWorker : null;
  let registration: ServiceWorkerRegistration | null = null;
  let controlled = Boolean(worker?.controller);
  let asked = false;
  let outdated = false;
  const releases = new WeakMap<ServiceWorker, string>();

  worker?.addEventListener("controllerchange", () => {
    if (asked) return location.reload();
    // The first worker takes over a page of its own version
    outdated = controlled;
    controlled = true;
    onChange();
  });

  /** The worker itself knows best: the number on the server may already belong to a later version. */
  const ask = (next: ServiceWorker) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<unknown>) => {
      port1.close();
      if (typeof data !== "string") return;
      releases.set(next, data);
      onChange();
    };
    next.postMessage("which-release", [port2]);
  };
  const watch = (next: ServiceWorker | null) => {
    if (!next) return;
    next.addEventListener("statechange", onChange);
    ask(next);
  };

  worker?.register("./sw.js").then(
    (found) => {
      registration = found;
      watch(found.installing);
      watch(found.waiting);
      found.addEventListener("updatefound", () => watch(found.installing));
      onChange();
    },
    // Offline, or storage is forbidden: the page itself works
    () => {},
  );

  return {
    async hasStory(path) {
      if (!registration?.active) return false;
      try {
        const cacheName = `herotactics-story-${path}`;
        const url = new URL(`stories/${path}/story.json`, registration.scope).href;
        return Boolean(await caches.match(url, { cacheName, ignoreVary: true }));
      } catch {
        return false;
      }
    },
    next() {
      // The first one ever is no update
      if (!registration?.active) return null;
      const { waiting, installing } = registration;
      const next = waiting ?? installing;
      return next && { ready: next === waiting, release: releases.get(next) ?? null };
    },
    update() {
      asked = true;
      registration?.waiting?.postMessage("take-over");
    },
    outdated: () => outdated,
    lookForUpdate: () => void registration?.update().catch(() => {}),
  };
}
