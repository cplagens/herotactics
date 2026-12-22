// Entry point: wires the layers together. Map and menus follow with the first scene (ROADMAP phase 1).
const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("index.html has no #app element");

const title = document.createElement("h1");
title.textContent = document.title;
app.append(title);
