// Keeps a game on the world map: writes its saves while it is played, and finds a game to go on with. Belongs to the
// entry point, because the session does not know the storage (ARCHITECTURE §4).
import type { Command } from "./core/commands.ts";
import { worldsOf } from "./core/rules.ts";
import { type Replay, readSave, type Save, type SaveError } from "./core/save.ts";
import type { FactionId, GameState } from "./core/state.ts";
import { worldGame } from "./core/world/fromStory.ts";
import type { SaveInfo, SaveKind } from "./platform/saveList.ts";
import { saves } from "./platform/saves.ts";
import { createRecorder } from "./session/recorder.ts";
import type { StoryPack } from "./story/types.ts";
import type { WorldChoice } from "./ui/world/worldSetup.ts";

/** A game that can be opened: new, or as a save has left it. */
export type Game = {
  /** Names all its saves. */
  readonly id: string;
  readonly state: GameState;
  /** Null for a new game. */
  readonly replay: Replay | null;
  readonly isNew: boolean;
};

export function createGame(
  story: StoryPack,
  world: string,
  { faction, others, level, rivals, map }: WorldChoice,
): Game {
  const starts = worldsOf(story).find(({ id }) => id === world)?.starts ?? [];
  const state = worldGame(story, world, {
    // Whoever nobody has chosen is a rival
    controllers: Object.fromEntries(
      starts.map((one) => [one.faction, [faction, ...others].includes(one.faction) ? "human" : "ai"]),
    ),
    difficulty: { battle: level, world: rivals },
    seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 0,
    ...(map === null ? {} : { map }),
  });
  return { id: newId(), state, replay: null, isNew: true };
}

export type Keeper = {
  readonly begin: () => void;
  readonly step: (state: GameState, command: Command | null) => void;
  /** A save that stays until the player deletes it. */
  readonly keep: () => Promise<void>;
};

const newId = (): string =>
  [...crypto.getRandomValues(new Uint32Array(2))].map((part) => part.toString(36)).join("");

export function createKeeper(
  story: StoryPack,
  game: Game,
  faction: FactionId,
  /** From now on the address can lead to the running game. */
  onRunning: () => void,
  /** Storage is full or forbidden. The game goes on without. */
  onError: (error: unknown) => void,
): Keeper {
  const infoOf = (kind: SaveKind, { state }: Save): SaveInfo => {
    const [day, time] = [state.world?.day ?? 1, Date.now()];
    const ids = {
      running: `${game.id}.running`,
      day: `${game.id}.day.${day}.${state.world?.turn ?? ""}`,
      battle: `${game.id}.battle.${time}`,
      manual: `${game.id}.manual.${newId()}`,
    };
    return {
      id: ids[kind],
      game: game.id,
      kind,
      story: story.id,
      world: state.world?.id ?? "",
      faction,
      day,
      time,
    };
  };

  // One after the other. What waits is replaced by something newer of the same id: the AI is faster than a phone
  const waiting = new Map<string, readonly [SaveInfo, Save]>();
  let writing = false;
  const write = async () => {
    if (writing) return;
    writing = true;
    for (const [id, [info, save]] of waiting) {
      waiting.delete(id);
      try {
        await saves.put(info, save);
        if (info.kind === "running") onRunning();
      } catch (error) {
        onError(error);
      }
    }
    writing = false;
  };

  const recorder = createRecorder(story, game.state, game.replay, (kind, save) => {
    const info = infoOf(kind, save);
    waiting.set(info.id, [info, save]);
    void write();
  });
  return {
    // A loaded game is written only once something has happened: until then, nothing newer is replaced by it
    begin: () => {
      if (game.isNew) recorder.begin();
    },
    step: recorder.step,
    keep() {
      const save = recorder.now();
      return saves.put(infoOf("manual", save), save);
    },
  };
}

/** `gone`: there is no such save any more. */
export type Loaded =
  { readonly ok: true; readonly game: Game } | { readonly ok: false; readonly reason: SaveError | "gone" };

export async function loadGame(story: StoryPack, id: string): Promise<Loaded> {
  const value = await saves.load(id);
  if (!value) return { ok: false, reason: "gone" };
  const read = readSave(story, value);
  if (!read.ok) return read;
  const { state, replay } = read.save;
  if (!state.world) return { ok: false, reason: "damaged" };
  // The id of a save begins with that of its game
  const game = { id: id.split(".")[0] ?? id, state, replay, isNew: false };
  return { ok: true, game };
}

/** `text` is a file of the player. It becomes a game of its own, so that it replaces nothing. */
export async function importSave(story: StoryPack, text: string): Promise<SaveError | null> {
  const read = readSave(story, parsed(text));
  if (!read.ok) return read.reason;
  const { world, controllers } = read.save.state;
  const faction = Object.keys(controllers).find((one) => controllers[one] === "human");
  if (!world || !faction) return "damaged";
  const game = newId();
  const info = { game, kind: "manual", story: story.id, world: world.id, faction, day: world.day } as const;
  await saves.put({ ...info, id: `${game}.manual.${newId()}`, time: Date.now() }, read.save);
  return null;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
