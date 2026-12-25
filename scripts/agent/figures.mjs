#!/usr/bin/env node
// figures – one picture of the figures of a story, large, without starting a battle: from several sides, or in the
// moments of a clip.
//
// Usage:   npm run figures -- [--story great-ebb] [--only league.dockhand,league.pikeman] [--clip strike] [--scale 2]
//          [--out tmp/figures.png]
// Output:  path of the picture. Without --clip: one figure per column, turned by 60° from row to row.
//          With --clip: one figure per row, the clip from start to end. A story with models: all ranks next to each other
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import { withPage } from "../lib/browser.mjs";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

helpFrom(import.meta.url);
const { values } = parseArgs({
  options: {
    story: { type: "string", default: "great-ebb" },
    only: { type: "string", default: "" },
    clip: { type: "string" },
    scale: { type: "string", default: "2" },
    out: { type: "string", default: "tmp/figures.png" },
  },
});
const scale = Number(values.scale);
if (!(scale > 0)) fail("--scale is a number above 0");
const wish = { story: values.story, only: values.only.split(",").filter(Boolean), clip: values.clip, scale };

// Runs in the page
async function sheet({ story, only, clip, scale }) {
  const { drawFigure, FRAME } = await import("/src/view/figures/draw.ts");
  const { buildOf } = await import("/src/view/figures/size.ts");
  const index = await (await fetch("/stories/index.json")).json();
  const entry = index.find(({ id }) => id === story);
  if (!entry) throw new Error(`No story ${story}`);
  const pack = await (await fetch(`/stories/${entry.path}/story.json`)).json();
  const { theme, figures = {}, models } = pack.look;
  if (models) return lineUp(pack, `/stories/${entry.path}/look/`);
  const units = [...pack.units, ...pack.heroes];
  const wanted = Object.entries(figures).filter(
    ([key]) => !only.length || only.some((id) => key.endsWith(id)),
  );
  if (!wanted.length) throw new Error("No such figure");
  const [width, height] = [(FRAME.left + FRAME.right) * scale, (FRAME.top + FRAME.bottom) * scale];
  const steps = clip ? 8 : 6;
  const sheet = document.createElement("canvas");
  sheet.width = width * (clip ? steps : wanted.length);
  sheet.height = height * (clip ? wanted.length : steps);
  const target = sheet.getContext("2d");
  target.fillStyle = Object.values(theme.terrain)[1]?.fill ?? theme.colours.background;
  target.fillRect(0, 0, sheet.width, sheet.height);
  const one = Object.assign(document.createElement("canvas"), { width, height });
  wanted.forEach(([key, figure], place) => {
    const index = pack.factions.findIndex(({ id }) => key.split(".")[1] === id);
    const faction = pack.factions[Math.max(0, index)].id;
    const unit = units.find(({ id }) => key.endsWith(`.${id}`));
    for (let step = 0; step < steps; step++) {
      drawFigure(one.getContext("2d"), scale, {
        figure,
        moment: { clip: clip ?? "idle", time: clip ? step / (steps - 1) : 0 },
        heading: clip ? 0.5 : 0.4 + (step * Math.PI) / 3,
        round: index <= 0,
        build: unit ? buildOf(unit, units) : { size: 1, weapon: 1 },
        // Cities and outposts have no base
        stand: Boolean(unit),
        inks: { faction: theme.factions[faction].colour, ink: theme.colours.text },
      });
      target.drawImage(one, (clip ? step : place) * width, (clip ? place : step) * height);
    }
  });
  return sheet.toDataURL("image/png").split(",")[1];

  // Three-dimensional ones as in the menus: one row for each kind, one column for each rank
  async function lineUp({ units }, folder) {
    const { painter, readKit } = await import("/src/view3d/open.ts");
    const kit = readKit(await (await fetch(folder + models.kit)).arrayBuffer());
    const paint = painter(kit, models);
    // Forms of the same rank look the same
    const seen = new Set();
    const fresh = ({ id }) =>
      !seen.has(models.figures[`unit.${id}`]) && seen.add(models.figures[`unit.${id}`]);
    const wanted = units
      .filter(({ id }) => !only.length || only.some((part) => id.startsWith(part)))
      .filter(fresh);
    if (!wanted.length) throw new Error("No such figure");
    const [size, columns] = [72 * scale, 9];
    const sheet = Object.assign(document.createElement("canvas"), {
      width: size * columns,
      height: size * Math.ceil(wanted.length / columns),
    });
    const target = sheet.getContext("2d");
    target.fillStyle = theme.colours.surface;
    target.fillRect(0, 0, sheet.width, sheet.height);
    wanted.forEach(({ id }, index) => {
      const picture = paint(id, theme.factions[id.split(".")[0]].colour, true);
      target.drawImage(picture, (index % columns) * size, Math.floor(index / columns) * size, size, size);
    });
    return sheet.toDataURL("image/png").split(",")[1];
  }
}

const out = resolve(repoRoot, values.out);
const problems = [];
let server;
try {
  server = await createServer({ root: repoRoot, logLevel: "error", server: { port: 0, host: "127.0.0.1" } });
  await server.listen();
  const { port } = server.httpServer.address();
  const run = async ({ send, evaluate, until }) => {
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/` });
    await until(`Boolean(document.querySelector("#app > *"))`);
    const picture = await evaluate(`(${sheet})(${JSON.stringify(wish)})`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(picture, "base64"));
  };
  problems.push(...(await withPage(run)));
} catch (error) {
  problems.push(error.message);
} finally {
  await server?.close();
}
if (problems.length > 0) fail(problems.join("\n✗ "));
console.log(`✓ ${out}`);
