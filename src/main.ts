// Entry point: wires the layers together.
import "./style.css";
import { loadStory, loadStoryIndex, type ReadJson } from "./story/load.ts";
import { showMap } from "./view/game.ts";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("index.html has no #app element");

const readStoryFile: ReadJson = async (path) => {
  const response = await fetch(`./stories/${path}`);
  if (!response.ok) throw new Error(`stories/${path}: ${response.status}`);
  return response.json();
};

// Until the title screen exists: `?story=<id>` chooses, otherwise the first one
const wanted = new URLSearchParams(location.search).get("story");
const index = await loadStoryIndex(readStoryFile);
const entry = index.find((story) => story.id === wanted) ?? index[0];
if (!entry) throw new Error("stories/index.json lists no story");
const story = await loadStory(readStoryFile, entry);
const map = story.maps[0];
if (!map) throw new Error(`Story ${story.id} has no map`);

// Nothing reacts to a picked hex yet: the details come with the HTML layer
showMap({ parent: app, map, theme: story.look.theme, onPick: () => {} });
