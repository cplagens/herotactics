// Service worker (ARCHITECTURE §8): stores the program and every story while it installs, then answers from there.
// A new version waits until the title screen asks it to take over, so a running game never changes underneath.
// The origin is shared with other projects: only caches with our prefix, only files from our own lists.
// Classic script without imports, copied as it is; the build fills in the marked lines (scripts/lib/sw.mjs).

const VERSION = "dev"; // @build:version
// What people call it, such as "0.17.0"
const RELEASE = "dev"; // @build:release
// The program: [{ url, integrity }], relative to the scope
const SHELL = []; // @build:shell
// [{ path: "<id>/<hash>", files: [{ url, integrity }] }], story.json last in each
const STORIES = []; // @build:stories

const PREFIX = "herotactics-";
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`;
// platform/offline.ts looks for the same names
const storyCache = (path) => `${PREFIX}story-${path}`;

const absolute = (url) => new URL(url, self.registration.scope).href;

const cacheOf = new Map();
for (const { url } of SHELL) cacheOf.set(absolute(url), SHELL_CACHE);
for (const { path, files } of STORIES) {
  for (const { url } of files) cacheOf.set(absolute(url), storyCache(path));
}

// An update gives a story a new address, but its models and its music are mostly the same: several megabytes that nobody
// should have to load again
async function fromBefore(url, integrity) {
  const [, id, file] = /^stories\/([^/]+)\/[^/]+\/(.+)$/.exec(url) ?? [];
  if (!id) return null;
  for (const name of await caches.keys()) {
    if (!name.startsWith(storyCache(`${id}/`))) continue;
    const path = name.slice(storyCache("").length);
    const old = await (await caches.open(name)).match(absolute(`stories/${path}/${file}`), {
      ignoreVary: true,
    });
    if (!old) continue;
    const digest = await crypto.subtle.digest("SHA-256", await old.clone().arrayBuffer());
    if (integrity === `sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`) return old;
  }
  return null;
}

// `integrity` rejects a file of another deploy: Pages keeps only the newest one. What is already there stays,
// so an interrupted download goes on where it stopped and an unchanged story is not loaded again.
async function store(cache, { url, integrity }) {
  if (await cache.match(absolute(url), { ignoreVary: true })) return;
  const known = await fromBefore(url, integrity);
  if (known) return cache.put(absolute(url), known);
  const response = await fetch(absolute(url), { cache: "no-cache", integrity });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await cache.put(absolute(url), response);
}

// All or nothing: if anything is missing the install fails, and the browser tries again on a later visit
async function install() {
  const shell = await caches.open(SHELL_CACHE);
  await Promise.all(SHELL.map((file) => store(shell, file)));
  for (const { path, files } of STORIES) {
    const cache = await caches.open(storyCache(path));
    await Promise.all(files.slice(0, -1).map((file) => store(cache, file)));
    // Its presence tells the page that the story is complete
    await store(cache, files.at(-1));
  }
}

async function activate() {
  const current = new Set([SHELL_CACHE, ...STORIES.map(({ path }) => storyCache(path))]);
  const old = (await caches.keys()).filter(
    (name) => (name.startsWith(`${PREFIX}shell-`) || name.startsWith(storyCache(""))) && !current.has(name),
  );
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
}

async function answer(url, request) {
  const cache = await caches.open(cacheOf.get(url));
  return (await cache.match(url, { ignoreVary: true })) ?? fetch(request);
}

self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) => event.waitUntil(activate()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const { origin, pathname } = new URL(request.url);
  let url = origin + pathname;
  if (request.mode === "navigate" && url === absolute("./")) url = absolute("index.html");
  if (cacheOf.has(url)) event.respondWith(answer(url, request));
});

self.addEventListener("message", (event) => {
  if (event.origin !== self.location.origin) return;
  if (event.data === "take-over") self.skipWaiting();
  if (event.data === "which-release") event.ports[0]?.postMessage(RELEASE);
});
