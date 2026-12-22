// Page side of the service worker (ARCHITECTURE §8): what is there for offline play, and changing to a new version.
// Without a service worker (old browser, plain http in a local network) the game runs online only.

export type Offline = {
  /** True once the program and everything of this story are stored. `path` as in the story index. */
  readonly hasStory: (path: string) => Promise<boolean>;
  /** A new version is loaded and waits. */
  readonly updateWaits: () => boolean;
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

  worker?.addEventListener("controllerchange", () => {
    if (asked) return location.reload();
    // The first worker takes over a page of its own version
    outdated = controlled;
    controlled = true;
    onChange();
  });

  const watch = (next: ServiceWorker | null) => next?.addEventListener("statechange", onChange);

  worker?.register("./sw.js").then(
    (found) => {
      registration = found;
      watch(found.installing);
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
    updateWaits: () => Boolean(registration?.active && registration.waiting),
    update() {
      asked = true;
      registration?.waiting?.postMessage("take-over");
    },
    outdated: () => outdated,
    lookForUpdate: () => void registration?.update().catch(() => {}),
  };
}
