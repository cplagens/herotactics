// Saves in IndexedDB (ARCHITECTURE §8): a list to choose from, and next to it the compressed saves themselves, so
// that showing the list does not load them all.
import type { Save } from "../core/save.ts";
import { pack, unpack } from "./packing.ts";
import { type SaveInfo, surplus } from "./saveList.ts";

const NAME = "herotactics-saves";
const [INFO, DATA] = ["info", "data"];

export type SaveStore = {
  /** Of one story, the newest first. */
  readonly list: (story: string) => Promise<readonly SaveInfo[]>;
  /** As it was stored, null if there is none: `readSave` checks it. */
  readonly load: (id: string) => Promise<unknown>;
  /** Replaces a save with the same id, and removes automatic ones that are too many by now. */
  readonly put: (info: SaveInfo, save: Save) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
};

let opened: Promise<IDBDatabase> | null = null;

/** Rejects where the browser allows no storage, e.g. in some private windows. */
function open(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(INFO, { keyPath: "id" }).createIndex("story", "story");
      request.result.createObjectStore(DATA);
    };
    request.onsuccess = () => {
      const { result } = request;
      // The phone may close it in the background, and another tab may want to change it
      result.onclose = forget;
      result.onversionchange = () => {
        result.close();
        forget();
      };
      resolve(result);
    };
    request.onerror = () => reject(request.error);
  });
  opened.catch(forget);
  return opened;
}
const forget = () => {
  opened = null;
};

const answer = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const done = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

let asked = false;
/** The browser should not clear the saves away when space runs low. It may refuse, and nothing changes then. */
function askToKeep(): void {
  if (asked) return;
  asked = true;
  navigator.storage?.persist?.().catch(() => {});
}

export const saves: SaveStore = {
  async list(story) {
    const database = await open();
    const store = database.transaction(INFO).objectStore(INFO);
    const infos: SaveInfo[] = await answer(store.index("story").getAll(story));
    return infos.sort((a, b) => b.time - a.time);
  },
  async load(id) {
    const database = await open();
    const data: ArrayBuffer | undefined = await answer(database.transaction(DATA).objectStore(DATA).get(id));
    return data ? JSON.parse(await unpack(data)) : null;
  },
  async put(info, save) {
    askToKeep();
    // Before the transaction: it would end while the save is being compressed
    const data = await pack(JSON.stringify(save));
    const database = await open();
    const transaction = database.transaction([INFO, DATA], "readwrite");
    const [infos, contents] = [transaction.objectStore(INFO), transaction.objectStore(DATA)];
    infos.put(info);
    contents.put(data, info.id);
    const all = infos.index("story").getAll(info.story);
    all.onsuccess = () => {
      for (const id of surplus(all.result)) {
        infos.delete(id);
        contents.delete(id);
      }
    };
    await done(transaction);
  },
  async remove(id) {
    const database = await open();
    const transaction = database.transaction([INFO, DATA], "readwrite");
    transaction.objectStore(INFO).delete(id);
    transaction.objectStore(DATA).delete(id);
    await done(transaction);
  },
};
