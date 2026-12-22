// Loads finished packs. `read` fetches a JSON file below stories/, so this layer needs no browser.
// Checks only that file and engine fit together; content is checked at build time (ARCHITECTURE §7.4).
import type { EngineVersion, StoryIndexEntry, StoryPack } from "./types.ts";

export type ReadJson = (path: string) => Promise<unknown>;

export const ENGINE_VERSION: EngineVersion = 1;

export async function loadStoryIndex(read: ReadJson): Promise<readonly StoryIndexEntry[]> {
  const index = await read("index.json");
  if (!Array.isArray(index)) throw new Error("stories/index.json is not a list");
  return index as StoryIndexEntry[];
}

export async function loadStory(read: ReadJson, entry: StoryIndexEntry): Promise<StoryPack> {
  const pack = (await read(`${entry.path}/story.json`)) as Partial<StoryPack> | null;
  if (pack?.id !== entry.id) throw new Error(`${entry.path} does not contain the story ${entry.id}`);
  if (pack.engine !== ENGINE_VERSION) {
    throw new Error(`Story ${entry.id} needs engine ${pack.engine}, this is ${ENGINE_VERSION}`);
  }
  return pack as StoryPack;
}
