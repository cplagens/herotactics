// Entry point: wires the layers together and changes between the screens.
import "./style.css";
import { chooseLanguage, type language, setLanguage, storyText } from "./i18n/i18n.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { loadStory, loadStoryIndex, type ReadJson } from "./story/load.ts";
import type { StoryIndexEntry, StoryPack } from "./story/types.ts";
import { setVars } from "./ui/el.ts";
import { mapScreen } from "./ui/mapScreen.ts";
import { errorScreen, loadingScreen } from "./ui/messageScreen.ts";
import { storyFrom } from "./ui/route.ts";
import { themeVars } from "./ui/theme.ts";
import { titleScreen } from "./ui/titleScreen.ts";
import { showMap } from "./view/game.ts";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("index.html has no #app element");
const app = root;

const readStoryFile: ReadJson = async (path) => {
  const response = await fetch(`./stories/${path}`);
  if (!response.ok) throw new Error(`stories/${path}: ${response.status}`);
  return response.json();
};

let stories: readonly StoryIndexEntry[] | null = null;
let leaveScreen = () => {};
let visit = 0;

function show(screen: HTMLElement, title = "Herotactics"): void {
  leaveScreen();
  leaveScreen = () => {};
  app.removeAttribute("style"); // back to the neutral look
  app.replaceChildren(screen);
  document.title = title;
}

function showTitle(entries: readonly StoryIndexEntry[]): void {
  const onLanguage = (next: ReturnType<typeof language>) => {
    writeSetting("language", next);
    useLanguage(next);
    showTitle(entries);
    // The list was rebuilt: keyboard users stay where they were
    app.querySelector("select")?.focus();
  };
  show(titleScreen({ stories: entries, onLanguage }));
}

function showStory(story: StoryPack): void {
  const map = story.maps[0];
  if (!map) throw new Error(`Story ${story.id} has no map`);
  const { theme } = story.look;
  const screen = mapScreen(story, map);
  show(screen.element, `${storyText(story.texts, "story.name")} – Herotactics`);
  setVars(app, themeVars(theme));
  leaveScreen = showMap({ parent: screen.mapArea, map, theme, onPick: screen.showField });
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
      showStory(story);
    } else {
      showTitle(stories);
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

useLanguage(chooseLanguage([readSetting("language"), ...navigator.languages]));
window.addEventListener("hashchange", () => void openAddress());
void openAddress();
