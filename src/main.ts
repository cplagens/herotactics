// Entry point: wires the layers together and changes between the screens.
import "./style.css";
import { chooseLanguage, type language, setLanguage, storyText, t } from "./i18n/i18n.ts";
import { type Offline, startOffline } from "./platform/offline.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { openSingle } from "./singleBattle.ts";
import { loadStory, loadStoryIndex, type ReadJson } from "./story/load.ts";
import type { BattleDef, StoryIndexEntry, StoryPack, WorldDef } from "./story/types.ts";
import { type Opponent, opponentFrom, setupScreen } from "./ui/battle/setupScreen.ts";
import { setVars } from "./ui/el.ts";
import { mapScreen } from "./ui/mapScreen.ts";
import { errorScreen, loadingScreen } from "./ui/messageScreen.ts";
import { practiceScreen } from "./ui/practiceScreen.ts";
import { battleFrom, isPractice, storyFrom, worldFrom } from "./ui/route.ts";
import { themeVars } from "./ui/theme.ts";
import { type TitleScreen, titleScreen } from "./ui/titleScreen.ts";
import { levelFrom, type WorldChoice, worldSetup } from "./ui/world/worldSetup.ts";
import { showMap } from "./view/game.ts";
import { openWorld } from "./world.ts";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("index.html has no #app element");
const app = root;

const readStoryFile: ReadJson = async (path) => {
  const response = await fetch(`./stories/${path}`);
  if (!response.ok) throw new Error(`stories/${path}: ${response.status}`);
  return response.json();
};

let stories: readonly StoryIndexEntry[] | null = null;
let title: { readonly screen: TitleScreen; readonly entries: readonly StoryIndexEntry[] } | null = null;
let leaveScreen = () => {};
let visit = 0;

function show(screen: HTMLElement, heading = "Herotactics"): void {
  leaveScreen();
  leaveScreen = () => {};
  title = null;
  app.removeAttribute("style"); // back to the neutral look
  app.replaceChildren(screen);
  document.title = heading;
}

function showTitle(entries: readonly StoryIndexEntry[]): void {
  const onLanguage = (next: ReturnType<typeof language>) => {
    writeSetting("language", next);
    useLanguage(next);
    showTitle(entries);
    // The list was rebuilt: keyboard users stay where they were
    app.querySelector("select")?.focus();
  };
  const screen = titleScreen({ stories: entries, onLanguage, onUpdate: () => offline?.update() });
  show(screen.element);
  title = { screen, entries };
  void showOfflineState();
}

// Versions change only here on the title screen, never in the middle of a game (ARCHITECTURE §8)
async function showOfflineState(): Promise<void> {
  if (!title || !offline) return;
  if (offline.outdated()) return location.reload();
  const { screen, entries } = title;
  if (offline.updateWaits()) screen.showUpdate();
  for (const { id, path } of entries) {
    if (await offline.hasStory(path)) screen.showOffline(id);
  }
}

function showStory(story: StoryPack): void {
  const map = story.maps[0];
  if (!map) throw new Error(`Story ${story.id} has no map`);
  const { theme } = story.look;
  let turn = (_steps: number) => {};
  const screen = mapScreen(story, map, (by) => turn(by));
  show(screen.element, `${storyText(story.texts, "story.name")} – Herotactics`);
  setVars(app, themeVars(theme));
  const view = showMap({ parent: screen.mapArea, map, theme, onPick: screen.showField });
  turn = view.turn;
  leaveScreen = view.close;
}

function showPractice(story: StoryPack): void {
  show(practiceScreen(story), `${t("practice.title")} – Herotactics`);
  setVars(app, themeVars(story.look.theme));
}

const worldTitle = (story: StoryPack, { id }: WorldDef) =>
  `${storyText(story.texts, `world.${id}`)} – Herotactics`;

const battleTitle = (story: StoryPack, def: BattleDef) =>
  `${storyText(story.texts, `battle.${def.id}`)} – Herotactics`;

function showSetup(story: StoryPack, def: BattleDef): void {
  // A lesson starts with the easiest opponent and leaves the remembered one alone
  const chosen = def.practice ? "easy" : opponentFrom(readSetting("opponent"));
  const screen = setupScreen(story, def, chosen, (opponent) => {
    if (!def.practice) writeSetting("opponent", opponent);
    showBattle(story, def, opponent);
  });
  show(screen, battleTitle(story, def));
  setVars(app, themeVars(story.look.theme));
}

function showBattle(story: StoryPack, def: BattleDef, opponent: Opponent): void {
  const battle = openSingle(story, def, opponent, {
    onAgain: () => showBattle(story, def, opponent),
    onError: failed,
  });
  show(battle.element, battleTitle(story, def));
  setVars(app, themeVars(story.look.theme));
  leaveScreen = battle.start();
}

function showWorldSetup(story: StoryPack, def: WorldDef): void {
  const screen = worldSetup(story, def, levelFrom(readSetting("opponent")), (choice) => {
    writeSetting("opponent", choice.level);
    showWorld(story, def, choice);
  });
  show(screen, worldTitle(story, def));
  setVars(app, themeVars(story.look.theme));
}

function showWorld(story: StoryPack, def: WorldDef, choice: WorldChoice): void {
  const world = openWorld(story, def.id, choice, failed);
  show(world.element, worldTitle(story, def));
  setVars(app, themeVars(story.look.theme));
  leaveScreen = world.start();
}

/** A game cannot go on: nothing is left but to start again. */
function failed(error: unknown): void {
  console.error(error);
  show(errorScreen(() => void openAddress()));
}

async function openAddress(): Promise<void> {
  // Whoever goes on while something still loads must not be thrown back by it
  const mine = ++visit;
  app.setAttribute("aria-busy", "true");
  try {
    if (!stories) show(loadingScreen());
    stories ??= await loadStoryIndex(readStoryFile);
    if (mine !== visit) return;
    const wanted = storyFrom(location.hash);
    const entry = stories.find(({ id }) => id === wanted);
    if (entry) {
      show(loadingScreen());
      const story = await loadStory(readStoryFile, entry);
      if (mine !== visit) return;
      const battle = story.battles.find(({ id }) => id === battleFrom(location.hash));
      const world = story.worlds.find(({ id }) => id === worldFrom(location.hash));
      if (battle) showSetup(story, battle);
      else if (world) showWorldSetup(story, world);
      else if (isPractice(location.hash)) showPractice(story);
      else showStory(story);
    } else {
      showTitle(stories);
      offline?.lookForUpdate();
    }
  } catch (error) {
    if (mine !== visit) return;
    console.error(error);
    show(errorScreen(() => void openAddress()));
  }
  app.removeAttribute("aria-busy");
}

function useLanguage(next: ReturnType<typeof language>): void {
  setLanguage(next);
  document.documentElement.lang = next;
}

// Not in dev: stored files would hide every edit
const offline: Offline | null = import.meta.env.PROD ? startOffline(() => void showOfflineState()) : null;

useLanguage(chooseLanguage([readSetting("language"), ...navigator.languages]));
window.addEventListener("hashchange", () => void openAddress());
void openAddress();
