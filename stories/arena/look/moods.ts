// The light of each board: time of day, sky and what hangs in the air. Dark enough around the island for the texts, bright
// enough on it for the colours of the factions.
import type { PuffDef } from "../../../src/story/effect.ts";
import type { MoodDef } from "../../../src/story/model.ts";

const pollen: PuffDef = {
  ...{ many: 26, colours: ["#fff6c8", "#ffe9a0"], size: [0.16, 0.12], lasts: 9000, glows: true, thick: 60 },
  ...{ from: [0.9, 0.4], up: 3, turns: 0.05 },
};
const mist: PuffDef = {
  ...{ many: 9, colours: ["#dbe8f8", "#c4d6ee"], size: [5, 8], lasts: 16000, thick: 9 },
  ...{ from: [1, 0.2], up: 0.5, turns: 0.08 },
};
const flakes: PuffDef = {
  ...{ many: 40, colours: ["#ffffff", "#dcecff"], size: [0.14, 0.12], lasts: 9000, thick: 70 },
  ...{ from: [1, 5], up: -4, turns: 0.05 },
};
const embers: PuffDef = {
  ...{ many: 40, colours: ["#ffd080", "#ff7a2a", "#9a2408"], size: [0.2, 0.08], lasts: 5200, glows: true },
  ...{ from: [1, 0.1], up: 5.5, turns: 0.06 },
};
const sand: PuffDef = {
  ...{ many: 9, colours: ["#ecd3a0", "#d8b878"], size: [3, 5], lasts: 9000, thick: 10 },
  ...{ from: [1, 0.2], up: 0.6, turns: 0.12 },
};

const places = {
  // Before noon on a meadow
  yard: {
    ...{ background: "#1c2a40", haze: "#9cc4ff" },
    sun: { colour: "#fff2d6", from: [-14, 26, 12] },
    sky: { above: "#bcd6ff", side: "#f3e6cc", below: "#6b6a48" },
    air: [pollen],
  },
  // A cold morning in the mountains
  brink: {
    ...{ background: "#1d2c3c", haze: "#b4d8f4" },
    sun: { colour: "#ffe9dc", from: [18, 20, 14], strength: 92 },
    sky: { above: "#a8ccf4", side: "#dce8f6", below: "#4a5668", strength: 115 },
    air: [mist],
  },
  // Clear frost, the sun low over the ice
  lake: {
    ...{ background: "#16273c", haze: "#a8dcff" },
    sun: { colour: "#ffe6c8", from: [-20, 18, -10], strength: 84 },
    sky: { above: "#8fbcf2", side: "#d4e6fa", below: "#4c6482", strength: 105 },
    air: [flakes],
  },
  // After the rain, early in the day: the water is the brightest thing
  rapids: {
    ...{ background: "#14283a", haze: "#9ce0e8" },
    sun: { colour: "#fff0d0", from: [16, 22, 12], strength: 100 },
    sky: { above: "#a0d4f0", side: "#e8f0dc", below: "#45624e", strength: 108 },
    air: [{ ...mist, thick: 6 }],
  },
  // The sun is going down behind the walls
  ramparts: {
    ...{ background: "#2a2038", haze: "#ff9a78" },
    sun: { colour: "#ffc48a", from: [-22, 17, 8], strength: 108 },
    sky: { above: "#9a9ce0", side: "#ffb48a", below: "#57404a" },
    air: [{ ...pollen, colours: ["#ffd8a0", "#ffb070"] }],
  },
  // A windy afternoon, high above everything
  heights: {
    ...{ background: "#1a2c4a", haze: "#a8d0ff" },
    sun: { colour: "#fff0cc", from: [-18, 20, 14], strength: 104 },
    sky: { above: "#9cc4fa", side: "#f0e8d0", below: "#5c6440", strength: 108 },
    air: [{ ...mist, thick: 6 }, pollen],
  },
  // Dusk in the ruins of somebody who knew more than we do: the gates are the brightest things here
  portals: {
    ...{ background: "#1e1a38", haze: "#b49cff" },
    sun: { colour: "#ffd8c0", from: [-18, 20, -12], strength: 96 },
    sky: { above: "#8c8ce0", side: "#e8b0d0", below: "#40385c", strength: 114 },
    air: [{ ...mist, thick: 6, colours: ["#c4b4ff", "#9c8cd8"] }],
  },
  // Morning in the woods, light through the leaves
  springs: {
    ...{ background: "#142a2a", haze: "#a4f0c8" },
    sun: { colour: "#fff0c4", from: [16, 24, -10], strength: 98 },
    sky: { above: "#a8dcd8", side: "#e4f4c8", below: "#3f5a40", strength: 110 },
    air: [pollen, { ...mist, thick: 6, colours: ["#d4f4e4", "#b8e4d0"] }],
  },
  // An old mine below the mountain, lamps on one side and cold air from below
  walkways: {
    ...{ background: "#1c1a24", haze: "#7fb0c8" },
    sun: { colour: "#ffd9a0", from: [16, 24, 12], strength: 100 },
    sky: { above: "#98a4c0", side: "#e8b888", below: "#3c4450", strength: 120 },
    air: [{ ...mist, thick: 6, colours: ["#a8c4d4", "#8098a8"] }],
  },
  // Full moon over deep gorges
  bridges: {
    ...{ background: "#141d36", haze: "#6f92e8" },
    sun: { colour: "#d4e2ff", from: [12, 26, 14], strength: 88 },
    sky: { above: "#7f9cf0", side: "#a8b8ea", below: "#38405e", strength: 125 },
    air: [{ ...mist, thick: 8, colours: ["#a8bcf0", "#8aa0dc"] }],
  },
  // Everything smoulders
  powder: {
    ...{ background: "#2a1a1e", haze: "#ff7a48" },
    sun: { colour: "#ffd2a8", from: [-12, 24, -8], strength: 105 },
    sky: { above: "#c89a94", side: "#ff9a68", below: "#7a3a28", strength: 120 },
    air: [embers],
  },
  // Night, and the light comes from what falls
  starfall: {
    ...{ background: "#141430", haze: "#8a7aff" },
    sun: { colour: "#d8d4ff", from: [14, 24, -10], strength: 100 },
    sky: { above: "#8a8ae0", side: "#ffa878", below: "#5a4068", strength: 122 },
    air: [embers],
  },
  // A hall of brass, warm light through dust
  clockwork: {
    ...{ background: "#2a2018", haze: "#ffc070" },
    sun: { colour: "#ffdca0", from: [10, 26, 12], strength: 106 },
    sky: { above: "#c8b490", side: "#ffc888", below: "#5c4030", strength: 116 },
    air: [sand],
  },
  // A moor before sunrise
  moor: {
    ...{ background: "#1c2a2c", haze: "#b8d0cc" },
    sun: { colour: "#ffe4c4", from: [18, 18, 10], strength: 92 },
    sky: { above: "#9cbcc0", side: "#e8e0cc", below: "#46564a", strength: 114 },
    air: [{ ...mist, thick: 6 }],
  },
  // Nobody has cut anything here for a hundred years: green light, and something in the air
  garden: {
    ...{ background: "#1c2a24", haze: "#c8e8a0" },
    sun: { colour: "#fff0c0", from: [-14, 22, 12], strength: 102 },
    sky: { above: "#a0ccc0", side: "#e8e8b0", below: "#4a5a3c", strength: 114 },
    air: [pollen],
  },
  // A yard full of timber and iron on a clear morning
  arsenal: {
    ...{ background: "#2a2a34", haze: "#f0d8b0" },
    sun: { colour: "#fff0d0", from: [14, 24, 12], strength: 106 },
    sky: { above: "#a8c0e4", side: "#f4dcb8", below: "#64584c", strength: 112 },
    air: [pollen],
  },
  // Below the arena: torches, and little of the day
  dungeon: {
    ...{ background: "#1c1a26", haze: "#c89a70" },
    sun: { colour: "#ffcf98", from: [-10, 24, 12], strength: 96 },
    sky: { above: "#8c88b4", side: "#ffb47c", below: "#4c3c44", strength: 114 },
    air: [embers],
  },
  // Early morning, and the river smokes in the cold
  "ice-river": {
    ...{ background: "#1c2c44", haze: "#c4dcff" },
    sun: { colour: "#ffd8d0", from: [18, 16, 8], strength: 90 },
    sky: { above: "#9cb8ec", side: "#f4dcec", below: "#4a6080", strength: 112 },
    air: [mist, flakes],
  },
  // Late light on the roads, dust in the distance
  crossroads: {
    ...{ background: "#262a38", haze: "#ffc890" },
    sun: { colour: "#ffd8a0", from: [-20, 12, 10], strength: 112 },
    sky: { above: "#a0a8dc", side: "#ffd0a0", below: "#5c5038", strength: 108 },
    air: [pollen],
  },
  // Low clouds that race over a bare ridge
  "storm-ridge": {
    ...{ background: "#1e2a30", haze: "#b8ccd4" },
    sun: { colour: "#f4e8d0", from: [-16, 18, -8], strength: 88 },
    sky: { above: "#94a8b8", side: "#d8dcd8", below: "#4c5848", strength: 116 },
    air: [mist],
  },
  // Afternoon in an old court, gold on the stones
  "throne-court": {
    ...{ background: "#2a2430", haze: "#ffd890" },
    sun: { colour: "#ffe2a8", from: [-16, 22, 10], strength: 108 },
    sky: { above: "#b4bce8", side: "#ffdca0", below: "#5c5048", strength: 112 },
    air: [pollen],
  },
  // High noon in the desert
  columns: {
    ...{ background: "#2c2a2e", haze: "#ffe0a4" },
    sun: { colour: "#fff6e2", from: [-6, 30, 9], strength: 100 },
    sky: { above: "#b8d4f4", side: "#ffeccb", below: "#94744a" },
    air: [sand],
  },
  // Dusk over an old place, the first stars are out
  "stone-circle": {
    ...{ background: "#1e1c3a", haze: "#a48cf0" },
    sun: { colour: "#ffcfa0", from: [-18, 18, 12], strength: 98 },
    sky: { above: "#8f8ae0", side: "#d8a8c8", below: "#4a4a58", strength: 118 },
    air: [{ ...pollen, colours: ["#e4d4ff", "#b8a0ff"] }],
  },
  // A temple by night: candlelight from the side, cold sky above
  altars: {
    ...{ background: "#141c30", haze: "#5f8fd0" },
    sun: { colour: "#ffd9a0", from: [16, 20, 12], strength: 104 },
    sky: { above: "#7f9ce0", side: "#e0b080", below: "#3c4258", strength: 116 },
    air: [{ ...pollen, colours: ["#ffe2a8", "#ffc46a"] }],
  },
  // The last battle, in the gold of the evening
  coliseum: {
    ...{ background: "#2c1f2e", haze: "#ffb45a" },
    sun: { colour: "#ffd694", from: [20, 19, 10], strength: 108 },
    sky: { above: "#a8aee8", side: "#ffc88a", below: "#7a5438" },
    air: [sand, { ...pollen, colours: ["#fff0b8", "#ffc860"] }],
  },
} satisfies Readonly<Record<string, MoodDef>>;

// A lesson borrows the light of the place that shows the same later
const lent = {
  ...{ "drill-yard": places.yard, "drill-ledge": places.brink, "drill-ice": places.lake },
  ...{ "drill-lever": places.coliseum, "drill-hill": places.heights, "drill-hook": places.powder },
  ...{ "drill-gates": places.portals, "drill-river": places.rapids },
  ...{ "drill-posts": places.coliseum, "drill-throne": places["throne-court"] },
  ...{ "drill-ridge": places["storm-ridge"], "drill-clock": places.clockwork },
  ...{ "drill-cage": places.dungeon, "drill-fence": places.moor },
  ...{ "drill-range": places.arsenal, "drill-thorns": places.garden },
  ...{ "drill-murk": places.moor, "drill-boards": places.walkways },
  "riddle-brink-place": places.brink,
  "riddle-slide-place": places.lake,
  "riddle-gate-place": places.portals,
  "riddle-grate-place": places.coliseum,
  "riddle-fuse-place": places.powder,
  "riddle-hexes-place": places.brink,
  "riddle-hooks-place": places.coliseum,
  "riddle-thaw-place": places.lake,
  "riddle-guards-place": places.coliseum,
  "riddle-ambush-place": places.portals,
  "riddle-bones-place": places.powder,
  "riddle-friend-place": places.powder,
  "riddle-cracks-place": places.walkways,
  "riddle-ferry-place": places.rapids,
  "riddle-planks-place": places.walkways,
  "riddle-farewell-place": places.rapids,
  "riddle-flasks-place": places.walkways,
  "riddle-driftwood-place": places.rapids,
  ...{ "riddle-floe-place": places.lake, "riddle-meltwater-place": places.lake },
  ...{ "riddle-twogates-place": places.portals, "riddle-threshold-place": places.portals },
  ...{ "riddle-cellar-place": places.coliseum, "riddle-backdoor-place": places.coliseum },
  "riddle-bolt-place": places.arsenal,
  "riddle-recoil-place": places.arsenal,
  "riddle-embers-place": places.garden,
  "riddle-volley-place": places.arsenal,
  "riddle-tinderbox-place": places.garden,
  "riddle-blaze-place": places.garden,
};

export const moods: Readonly<Record<string, MoodDef>> = { ...places, ...lent };
