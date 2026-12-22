// Entry point: wires the layers together. Map and menus follow with the first scene (ROADMAP phase 1).
import { loadStoryIndex, type ReadJson } from "./story/load.ts";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("index.html has no #app element");

const readStoryFile: ReadJson = async (path) => {
  const response = await fetch(`./stories/${path}`);
  if (!response.ok) throw new Error(`stories/${path}: ${response.status}`);
  return response.json();
};

const title = document.createElement("h1");
title.textContent = document.title;
app.append(title);

// Stand-in for the title screen: shows that the packs arrive
const language = navigator.language.slice(0, 2);
for (const story of await loadStoryIndex(readStoryFile)) {
  const name = document.createElement("p");
  name.textContent = story.name[language] ?? story.name.en ?? story.id;
  app.append(name);
}
