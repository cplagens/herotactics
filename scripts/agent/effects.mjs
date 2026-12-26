#!/usr/bin/env node
// effects – pictures of single moments of a battle in 3D, without playing one: one row for each scene, one column for
// each moment.
//
// Usage:   npm run effects -- [hit shot barrel …] [--story arena] [--by humans.archmage.3] [--on orcs.brawler]
//          [--times 0.2,0.36,0.5,0.75] [--terrain grass] [--place powder,yard] [--detail rich|plain] [--zoom 1.4] [--size 380x260] [--out tmp/effects.png]
// Scenes:  hit block shot blast barrel heal shield poison rout walk surrender rest fire trap crash engine broken (--by a boss). Missing: hit shot barrel heal shield poison
//          With --place: one row for each scene in the light and on the ground of each of these maps
// Output:  path of the picture
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import { withPage } from "../lib/browser.mjs";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

helpFrom(import.meta.url);
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    story: { type: "string", default: "arena" },
    by: { type: "string" },
    on: { type: "string" },
    times: { type: "string", default: "0.2,0.36,0.5,0.75" },
    terrain: { type: "string" },
    place: { type: "string" },
    detail: { type: "string", default: "rich" },
    zoom: { type: "string", default: "1.4" },
    size: { type: "string", default: "380x260" },
    out: { type: "string", default: "tmp/effects.png" },
  },
});
const [width, height] = values.size.split("x").map(Number);
const times = values.times.split(",").map(Number);
if (!(width > 0 && height > 0) || !times.every((time) => time >= 0 && time <= 1))
  fail("--size is like 380x260, --times are from 0 to 1");
const scenes = positionals.length ? positionals : ["hit", "shot", "barrel", "heal", "shield", "poison"];
const places = values.place?.split(",") ?? [null];
const rows = scenes.flatMap((scene) => places.map((place) => ({ scene, place })));
const wish = { ...values, rows, times, width, height };

// Runs in the page
async function sheet({ story, by, on, rows, times, terrain, detail, zoom, width, height }) {
  const [{ Board }, { readKit }, { beatsOf, frameOf }, { startBattle }, { distance, fromOffset, hexKey }] =
    await Promise.all(
      ["view3d/Board", "view3d/kit", "view/beats", "core/battle/state", "core/hex"].map(
        (name) => import(`/src/${name}.ts`),
      ),
    );
  const index = await (await fetch("/stories/index.json")).json();
  const entry = index.find(({ id }) => id === story);
  if (!entry) throw new Error(`No story ${story}`);
  const folder = `/stories/${entry.path}/`;
  const pack = await (await fetch(`${folder}story.json`)).json();
  const { theme, models } = pack.look;
  if (!models) throw new Error(`${story} has no models`);
  const kit = readKit(await (await fetch(`${folder}look/${models.kit}`)).arrayBuffer());
  const [one, two] = pack.factions;
  const unitOf = (id) => {
    const unit = pack.units.find((other) => other.id === id);
    if (!unit) throw new Error(`No unit ${id}`);
    return unit;
  };
  const near = pack.units.filter(({ range }) => range === 1);
  const far = pack.units.filter(({ range }) => range > 2);
  const factionOf = (id) => pack.factions.find(({ id: faction }) => id.startsWith(`${faction}.`)) ?? one;

  /** Two against two on a small field. Not by the rules: the events are made up. */
  const sceneOf = (name, place) => {
    const shot = name === "shot" || name === "blast";
    const attacker = unitOf(by ?? (shot ? far : near)[0].id).id;
    const target = unitOf(on ?? near.find(({ id }) => factionOf(id) !== factionOf(attacker)).id).id;
    const board = new Map();
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 7; column++) {
        const hex = fromOffset(column, row);
        const map = pack.boards?.find(({ id }) => id === place);
        const ground = terrain ?? map?.ground ?? pack.terrain[0].id;
        board.set(hexKey(hex), { hex, terrain: ground, height: column === 6 ? 1 : 0 });
      }
    }
    // Close to the middle, where the picture is
    const [start, goal] = [
      fromOffset(shot ? 1 : 2, 2),
      fromOffset(shot || name === "engine" ? 5 : name === "barrel" || name === "rest" ? 4 : 3, 2),
    ];
    const battle = startBattle(pack, {
      board,
      sides: {
        attacker: {
          faction: factionOf(attacker).id,
          squads: [
            { id: "a1", unit: attacker, hex: start },
            { id: "a2", unit: target, hex: fromOffset(shot ? 1 : 2, shot ? 0 : 1) },
          ],
        },
        defender: {
          faction: (factionOf(target) === factionOf(attacker) ? two : factionOf(target)).id,
          squads: [{ id: "d1", unit: target, hex: goal }],
        },
      },
    });
    const blow = { type: "squadHit", squad: "a1", target: "d1", counter: false, absorbed: 0 };
    const own = { squad: "a1", target: "a2", ability: 0 };
    const barrel = fromOffset(3, 2);
    const spiked = pack.obstacles?.find(({ crash }) => crash);
    const engine = pack.obstacles?.find(({ fires }) => fires);
    const last = pack.obstacles?.find(({ id }) => id === engine?.fires.leaves);
    const events = {
      hit: [{ ...blow, damage: 6, health: 9 }],
      shot: [{ ...blow, damage: 6, health: 9 }],
      block: [{ ...blow, damage: 0, health: 15 }],
      rout: [
        { ...blow, damage: 15, health: 0 },
        { type: "squadRouted", squad: "d1" },
      ],
      blast: [{ type: "areaStruck", squad: "a1", target: goal, hexes: [goal] }],
      barrel: [
        { type: "obstacleBurst", squad: "a1", obstacle: "barrel", hex: barrel, hexes: [], shot: false },
      ],
      heal: [{ type: "squadHealed", ...own, amount: 7, health: 20 }],
      shield: [{ type: "squadShielded", ...own, shield: 6 }],
      poison: [{ type: "squadPoisoned", ...own, target: "d1", damage: 3, turns: 3 }],
      walk: [{ type: "squadMoved", squad: "a1", path: [start, fromOffset(2, 1), fromOffset(3, 1)] }],
      surrender: [
        { type: "sideRetreated", side: "defender", squad: "d1", damage: 6, health: 9 },
        { type: "battleEnded", winner: "attacker" },
      ],
      trap: [{ type: "trapSprung", squad: "d1", hex: goal, damage: 10, absorbed: 0, health: 5 }],
      crash: [
        {
          ...{ type: "squadCrashed", squad: "d1", by: "a1", hex: fromOffset(4, 2) },
          ...{ obstacle: spiked?.id, damage: 9, absorbed: 0, health: 6 },
        },
      ],
      engine: [
        {
          ...{ type: "engineFired", squad: "a1", obstacle: engine?.id, hex: barrel, leaves: last?.id },
          hexes: [fromOffset(4, 2), goal],
        },
        { ...blow, damage: 6, health: 9 },
      ],
      broken: [
        {
          ...{
            type: "groundBroke",
            squad: "a1",
            to: pack.units.find(({ id }) => id === attacker)?.upheaval?.to ?? null,
          },
          hexes: [...board.values()].map(({ hex }) => hex).filter((hex) => distance(hex, start) === 1),
        },
      ],
      rest: null,
      fire: null,
    };
    if (!(name in events)) throw new Error(`No scene ${name}: ${Object.keys(events).join(" ")}`);
    const obstacle = pack.obstacles?.[0]?.id;
    const change = { a2: { shield: 4 }, d1: { poison: { damage: 2, turns: 2 } } };
    const obstacles = name === "barrel" || name === "rest" ? { [hexKey(barrel)]: obstacle } : {};
    if (name === "crash" && spiked) obstacles[hexKey(fromOffset(4, 2))] = spiked.id;
    // The one that is fired, and beside it what becomes of it afterwards
    if (name === "engine" && last) {
      obstacles[hexKey(barrel)] = engine.id;
      obstacles[hexKey(fromOffset(4, 1))] = last.fires?.leaves ?? last.id;
    }
    const squads =
      name === "rest" ? battle.squads.map((squad) => ({ ...squad, ...change[squad.id] })) : battle.squads;
    // d1 stands in it, a1 beside it
    const around = [goal, fromOffset(4, 2), fromOffset(3, 1), fromOffset(4, 1), fromOffset(3, 3)];
    const fires = Object.fromEntries(
      name === "fire" ? around.map((hex) => [hexKey(hex), { harm: 1, until: 9 }]) : [],
    );
    // One below d1, one that nobody has found yet
    const traps = Object.fromEntries(
      name === "trap"
        ? [goal, fromOffset(3, 1)].map((hex) => [hexKey(hex), { side: "attacker", harm: 1 }])
        : [],
    );
    return { battle: { ...battle, squads, obstacles, fires, traps }, events: events[name] };
  };

  const parent = document.body.appendChild(document.createElement("div"));
  Object.assign(parent.style, { position: "fixed", inset: "0 auto auto 0" });
  Object.assign(parent.style, { width: `${width}px`, height: `${height}px` });
  const target = Object.assign(document.createElement("canvas"), {
    width: width * times.length,
    height: height * rows.length,
  });
  const pen = target.getContext("2d");
  rows.forEach(({ scene, place }, row) => {
    const { battle, events } = sceneOf(scene, place);
    const beat = events && beatsOf(battle, events)[0];
    const none = { targets: [], healed: [], chosen: null, reach: null, preview: null };
    const chasms = new Set(pack.terrain.filter(({ chasm }) => chasm).map(({ id }) => id));
    const flows = new Map(pack.terrain.flatMap(({ id, flows }) => (flows ? [[id, flows.to]] : [])));
    const nothing = () => {};
    const board = new Board(parent, {
      ...{ kit, models, chasms, flows, theme, units: new Map(pack.units.map((unit) => [unit.id, unit])) },
      ...{ picture: { ...none, battle, motion: null }, onTick: nothing, onPoint: nothing },
      ...{ still: () => false, place },
    });
    board.setDetail(detail);
    board.eye.zoom({ x: width / 2, y: height * 0.45 }, Number(zoom));
    const canvas = parent.querySelector("canvas");
    times.forEach((time, column) => {
      // Up to the moment in small steps, because figures turn and blend
      for (let step = 0; step <= 12; step++) {
        const motion = beat && frameOf(beat, (time * step) / 12);
        board.present({ ...none, battle: motion?.battle ?? battle, motion });
        board.update(40);
      }
      pen.drawImage(canvas, column * width, row * height, width, height);
    });
    board.close();
  });
  return target.toDataURL("image/png").split(",")[1];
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
  problems.push(...(await withPage(run, { timeout: 120_000 })));
} catch (error) {
  problems.push(error.message);
} finally {
  await server?.close();
}
if (problems.length > 0) fail(problems.join("\n✗ "));
console.log(`✓ ${out}`);
