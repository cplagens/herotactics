// Entry point: wires the layers together and changes between the screens.
import "./style.css";
import "./hud.css";
import type { OpenBattle } from "./battle.ts";
import { openChallenge, openChallengeBattle } from "./challenge.ts";
import { openDaily, openDailyBattle } from "./dailyBattle.ts";
import { flat, loadFlat } from "./flat.ts";
import { openFree, openFreeBattle } from "./freeBattle.ts";
import { chooseLanguage, type language, setLanguage, storyText, t } from "./i18n/i18n.ts";
import { campMusic, openCamp, openFight } from "./ladder.ts";
import { loadModels, type Models } from "./models.ts";
import { stopMusic } from "./music.ts";
import { openOnslaught, openOnslaughtBattle } from "./onslaught.ts";
import { startMeter } from "./platform/meter.ts";
import { type Offline, startOffline } from "./platform/offline.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { openPuzzle, openPuzzles } from "./puzzles.ts";
import { recommend } from "./recommend.ts";
import { openSingle } from "./singleBattle.ts";
import { knowSounds } from "./sounds.ts";
import { loadStory, loadStoryIndex, type ReadJson } from "./story/load.ts";
import type { BattleDef, LadderDef, StoryIndexEntry, StoryPack } from "./story/types.ts";
import { type Opponent, opponentFrom, setupScreen } from "./ui/battle/setupScreen.ts";
import { setVars } from "./ui/el.ts";
import { keepPlace } from "./ui/keepPlace.ts";
import { listenForKeys } from "./ui/keys.ts";
import { ladderOnly } from "./ui/ladder/ladderSetup.ts";
import { mapScreen } from "./ui/mapScreen.ts";
import { errorScreen, loadingScreen } from "./ui/messageScreen.ts";
import { meterPanel } from "./ui/meterPanel.ts";
import { practiceScreen } from "./ui/practiceScreen.ts";
import {
  battleFrom,
  challengeFrom,
  codeFrom,
  dailyFrom,
  fightFrom,
  freeFrom,
  isPractice,
  isPuzzles,
  ladderFrom,
  ladderHash,
  onslaughtFrom,
  puzzlesHash,
  storyFrom,
} from "./ui/route.ts";
import type { SaveEntry } from "./ui/savesScreen.ts";
import { themeVars } from "./ui/theme.ts";
import { type TitleScreen, titleScreen } from "./ui/titleScreen.ts";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("index.html has no #app element");
const app = root;
listenForKeys();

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
  const screen = titleScreen({
    stories: entries,
    onLanguage,
    onUpdate: () => offline?.update(),
    release: import.meta.env.RELEASE,
    meter: readSetting("meter") === "1",
    onMeter(shown) {
      writeSetting("meter", shown ? "1" : "0");
      useMeter(shown);
    },
    recommend: recommend(),
  });
  // Search engines read this one
  show(screen.element, t("title.page"));
  title = { screen, entries };
  void showOfflineState();
}

// Versions change only here on the title screen, never in the middle of a game (ARCHITECTURE §8)
async function showOfflineState(): Promise<void> {
  if (!title || !offline) return;
  if (offline.outdated()) return location.reload();
  const { screen, entries } = title;
  screen.showUpdate(offline.next());
  for (const { id, path } of entries) {
    if (await offline.hasStory(path)) screen.showOffline(id);
  }
}

/** `running`: the game played last. */
function showStory(story: StoryPack, running: SaveEntry | null): void {
  const map = story.maps[0];
  if (!map) throw new Error(`Story ${story.id} has no map`);
  const { theme } = story.look;
  let turn = (_steps: number) => {};
  const screen = mapScreen(story, map, running, (by) => turn(by));
  show(screen.element, `${storyText(story.texts, "story.name")} – Herotactics`);
  setVars(app, themeVars(theme));
  const view = flat().showMap({ parent: screen.mapArea, map, theme, onPick: screen.showField });
  turn = view.turn;
  leaveScreen = view.close;
}

function showPractice(story: StoryPack): void {
  show(practiceScreen(story), `${t("practice.title")} – Herotactics`);
  setVars(app, themeVars(story.look.theme));
}

function showPuzzles(story: StoryPack): void {
  show(openPuzzles(story), `${t("puzzles.title")} – Herotactics`);
  setVars(app, themeVars(story.look.theme));
}

function showPuzzle(story: StoryPack, def: BattleDef, models: Models | null): void {
  const battle = openPuzzle(story, def, {
    models,
    onDone: () => {
      location.hash = puzzlesHash(story.id);
    },
    onAgain: () => showPuzzle(story, def, models),
    onError: failed,
  });
  show(battle.element, battleTitle(story, def));
  setVars(app, themeVars(story.look.theme));
  leaveScreen = battle.start();
}

const battleTitle = (story: StoryPack, def: BattleDef) =>
  `${storyText(story.texts, `battle.${def.id}`)} – Herotactics`;

const ladderTitle = (story: StoryPack, { id }: LadderDef) =>
  `${storyText(story.texts, `ladder.${id}`)} – Herotactics`;

function showLadder(story: StoryPack, def: LadderDef, models: Models | null): void {
  const redraw = () => keepPlace(app, () => showLadder(story, def, models));
  show(openCamp(story, def, models, redraw), ladderTitle(story, def));
  setVars(app, themeVars(story.look.theme));
  campMusic(story, def);
  leaveScreen = stopMusic;
}

function showFight(story: StoryPack, def: LadderDef, models: Models | null): void {
  const battle = openFight(story, def, models, failed);
  if (!battle) {
    location.replace(ladderHash(story.id, def.id));
    return;
  }
  show(battle.element, ladderTitle(story, def));
  setVars(app, themeVars(story.look.theme));
  leaveScreen = battle.start();
}

/** A screen to choose on, and a battle that leads back to it. */
function showAround(
  story: StoryPack,
  heading: string,
  before: (on: { readonly redraw: () => void; readonly onStart: () => void }) => HTMLElement,
  battle: (on: {
    readonly again: () => void;
    readonly back: () => void;
    readonly error: (error: unknown) => void;
  }) => OpenBattle,
): void {
  const back = () => {
    show(before({ redraw: () => keepPlace(app, back), onStart: fight }), `${heading} – Herotactics`);
    setVars(app, themeVars(story.look.theme));
  };
  const fight = () => {
    const open = battle({ again: fight, back, error: failed });
    show(open.element, `${heading} – Herotactics`);
    setVars(app, themeVars(story.look.theme));
    leaveScreen = open.start();
  };
  back();
}

const showFree = (story: StoryPack, def: LadderDef, models: Models | null) =>
  showAround(
    story,
    t("free.title"),
    (on) => openFree(story, def, models, on),
    (on) => openFreeBattle(story, def, models, on),
  );

const showDaily = (story: StoryPack, def: LadderDef, models: Models | null) =>
  showAround(
    story,
    t("daily.title"),
    ({ onStart }) => openDaily(story, def, models, onStart),
    (on) => openDailyBattle(story, def, models, on),
  );

const showOnslaught = (story: StoryPack, def: LadderDef, models: Models | null) =>
  showAround(
    story,
    t("onslaught.title"),
    (on) => openOnslaught(story, def, models, on),
    (on) => openOnslaughtBattle(story, def, models, on),
  );

const showChallenge = (story: StoryPack, def: LadderDef, models: Models | null, code: string) =>
  showAround(
    story,
    t("challenge.title"),
    ({ onStart }) => openChallenge(story, def, models, code, onStart),
    (on) => openChallengeBattle(story, def, models, code, on),
  );

function showSetup(story: StoryPack, def: BattleDef, models: Models | null): void {
  // A lesson starts with the easiest opponent and leaves the remembered one alone
  const chosen = def.practice ? "easy" : opponentFrom(readSetting("opponent"));
  const screen = setupScreen(story, def, chosen, (opponent) => {
    if (!def.practice) writeSetting("opponent", opponent);
    showBattle(story, def, opponent, models);
  });
  show(screen, battleTitle(story, def));
  setVars(app, themeVars(story.look.theme));
}

function showBattle(story: StoryPack, def: BattleDef, opponent: Opponent, models: Models | null): void {
  const battle = openSingle(story, def, opponent, {
    models,
    onAgain: () => showBattle(story, def, opponent, models),
    onError: failed,
  });
  show(battle.element, battleTitle(story, def));
  setVars(app, themeVars(story.look.theme));
  leaveScreen = battle.start();
}

/** Fetched only if the build has world maps at all (scripts/lib/modes.mjs). */
async function showWorlds(story: StoryPack, mine: number): Promise<void> {
  const { openWorlds } = await import("./worldScreens.ts");
  await openWorlds(story, {
    show(screen, heading) {
      show(screen, `${heading} – Herotactics`);
      setVars(app, themeVars(story.look.theme));
    },
    onLeave(leave) {
      leaveScreen = leave;
    },
    isOpen: () => mine === visit,
    showStory: (running) => showStory(story, running),
    onError: failed,
  });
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
    if (!stories) show(loadingScreen(import.meta.env.RELEASE));
    stories ??= await loadStoryIndex(readStoryFile);
    if (mine !== visit) return;
    const wanted = storyFrom(location.hash);
    const entry = stories.find(({ id }) => id === wanted);
    if (entry) {
      show(loadingScreen());
      const story = await loadStory(readStoryFile, entry);
      const models = await loadModels(story, entry.path);
      // A ladder alone has neither a map nor drawn battles
      if (import.meta.env.DRAWN && !(models && ladderOnly(story))) await loadFlat();
      knowSounds(story, entry.path);
      if (mine !== visit) return;
      const battle = story.battles.find(({ id }) => id === battleFrom(location.hash));
      const ladderOf = (id: string | null) => story.ladders?.find((one) => one.id === id);
      const fight = ladderOf(fightFrom(location.hash));
      const daily = ladderOf(dailyFrom(location.hash));
      const free = ladderOf(freeFrom(location.hash));
      const onslaught = ladderOf(onslaughtFrom(location.hash));
      const challenge = ladderOf(challengeFrom(location.hash));
      const ladder = ladderOf(ladderFrom(location.hash)) ?? ladderOnly(story);
      if (fight) showFight(story, fight, models);
      else if (daily?.free) showDaily(story, daily, models);
      else if (free?.free) showFree(story, free, models);
      else if (challenge?.free) showChallenge(story, challenge, models, codeFrom(location.hash));
      else if (onslaught?.onslaught) showOnslaught(story, onslaught, models);
      else if (battle?.puzzle) showPuzzle(story, battle, models);
      else if (battle) showSetup(story, battle, models);
      else if (isPractice(location.hash)) showPractice(story);
      else if (isPuzzles(location.hash)) showPuzzles(story);
      else if (ladder) showLadder(story, ladder, models);
      else if (import.meta.env.WORLDS) await showWorlds(story, mine);
      else if (import.meta.env.DRAWN) showStory(story, null);
      else throw new Error(`Story ${story.id} has nothing to play in this build`);
    } else {
      showTitle(stories);
      offline?.lookForUpdate();
    }
  } catch (error) {
    if (mine !== visit) return;
    console.error(error);
    show(errorScreen(() => void openAddress()));
  }
  if (mine === visit) app.removeAttribute("aria-busy");
}

function useLanguage(next: ReturnType<typeof language>): void {
  setLanguage(next);
  document.documentElement.lang = next;
}

let stopMeter = () => {};
/** Outside of the screens, so that it stays while they change. */
function useMeter(shown: boolean): void {
  stopMeter();
  stopMeter = () => {};
  if (!shown) return;
  const panel = meterPanel();
  document.body.append(panel.element);
  const stop = startMeter(panel.show);
  stopMeter = () => {
    stop();
    panel.element.remove();
  };
}

// Not in dev: stored files would hide every edit
const offline: Offline | null = import.meta.env.PROD ? startOffline(() => void showOfflineState()) : null;

useLanguage(chooseLanguage([readSetting("language"), ...navigator.languages]));
useMeter(readSetting("meter") === "1");
window.addEventListener("hashchange", () => void openAddress());
void openAddress();
