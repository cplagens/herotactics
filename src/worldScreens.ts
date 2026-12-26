// The screens around a game on a world map: begin one, go on with one, the list of saves. Belongs to the entry point, and
// is only in the build if that has world maps (scripts/lib/modes.mjs).
import { worldsOf } from "./core/rules.ts";
import { storyText, t } from "./i18n/i18n.ts";
import { createGame, type Game, importSave, loadGame } from "./keeper.ts";
import { forgetsSaves, offerFile } from "./platform/files.ts";
import { saves } from "./platform/saves.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { TIME_LIMITS, timeLimitFrom } from "./session/turnClock.ts";
import type { StoryPack, WorldDef, WorldRecipeDef } from "./story/types.ts";
import { isSaves, saveFrom, saveHash, worldFrom } from "./ui/route.ts";
import { type SaveEntry, type SavesNotice, savesScreen } from "./ui/savesScreen.ts";
import { levelFrom, worldSetup } from "./ui/world/worldSetup.ts";
import { openWorld } from "./world.ts";

export type Stage = {
  /** In the colours of the story. */
  readonly show: (screen: HTMLElement, heading: string) => void;
  /** What to end when another screen comes. */
  readonly onLeave: (leave: () => void) => void;
  /** Whether the player is still where this was asked for. */
  readonly isOpen: () => boolean;
  /** The first screen of the story. `running`: the game played last. */
  readonly showStory: (running: SaveEntry | null) => void;
  readonly onError: (error: unknown) => void;
};

/** Whatever the address says about world maps, and otherwise the first screen of the story. */
export async function openWorlds(story: StoryPack, stage: Stage): Promise<void> {
  const save = saveFrom(location.hash);
  const world = worldsOf(story).find(({ id }) => id === worldFrom(location.hash));
  if (save) return openSave(story, save, stage);
  if (isSaves(location.hash)) return showSaves(story, stage);
  if (world) return showWorldSetup(story, world, stage);
  const running = await lastPlayed(story);
  if (stage.isOpen()) stage.showStory(running);
}

const nameOf = (story: StoryPack, { id }: Pick<WorldDef, "id">) => storyText(story.texts, `world.${id}`);

function showWorldSetup(story: StoryPack, def: WorldDef | WorldRecipeDef, stage: Stage): void {
  const levels = {
    level: levelFrom(readSetting("opponent")),
    rivals: levelFrom(readSetting("rivals")),
    clock: timeLimitFrom(readSetting("clock")),
  };
  const screen = worldSetup(story, def, levels, TIME_LIMITS, (choice) => {
    writeSetting("opponent", choice.level);
    writeSetting("rivals", choice.rivals);
    writeSetting("clock", choice.clock);
    showWorld(story, createGame(story, def.id, choice), stage);
  });
  stage.show(screen, nameOf(story, def));
}

function showWorld(story: StoryPack, game: Game, stage: Stage): void {
  const def = worldsOf(story).find(({ id }) => id === game.state.world?.id);
  if (!def) throw new Error("The game has no world");
  let open = true;
  const onRunning = () => {
    // A reload then goes on with the game instead of asking how to begin it
    if (open) history.replaceState(null, "", saveHash(story.id, `${game.id}.running`));
  };
  const world = openWorld(story, game, onRunning, stage.onError);
  stage.show(world.element, nameOf(story, def));
  const stop = world.start();
  stage.onLeave(() => {
    open = false;
    stop();
  });
}

async function showSaves(story: StoryPack, stage: Stage, notice: SavesNotice = null): Promise<void> {
  const entries = await saves.list(story.id).catch(() => null);
  if (!stage.isOpen()) return;
  const again = (next: SavesNotice) => {
    if (stage.isOpen()) void showSaves(story, stage, next);
  };
  const failedTo = (error: unknown) => {
    console.warn(error);
    again("forbidden");
  };
  const screen = savesScreen(story, entries ?? [], entries ? notice : "forbidden", forgetsSaves(), {
    onExport({ id, day }) {
      const name = `herotactics-${story.id}-${t("world.day", { day }).replace(/\W+/g, "-")}.json`;
      saves
        .load(id)
        .then((save) => (save ? offerFile(name, JSON.stringify(save)) : again("gone")))
        .catch(failedTo);
    },
    onDelete({ id }) {
      saves.remove(id).then(() => again(null), failedTo);
    },
    onImport(file) {
      file
        .text()
        .then((text) => importSave(story, text))
        .then((error) => again(error ?? "imported"), failedTo);
    },
  });
  stage.show(screen, t("saves.title"));
}

/** Null where nothing was played yet, or where the browser allows no storage. */
async function lastPlayed(story: StoryPack): Promise<SaveEntry | null> {
  const entries = await saves.list(story.id).catch(() => []);
  return entries.find(({ kind }) => kind === "running") ?? null;
}

async function openSave(story: StoryPack, id: string, stage: Stage): Promise<void> {
  const loaded = await loadGame(story, id).catch((error: unknown) => {
    console.warn(error);
    return { ok: false, reason: "damaged" } as const;
  });
  if (!stage.isOpen()) return;
  if (loaded.ok) showWorld(story, loaded.game, stage);
  else await showSaves(story, stage, loaded.reason);
}
