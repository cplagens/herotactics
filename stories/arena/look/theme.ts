import type { Theme } from "../../../src/story/types.ts";

// An island in the evening sky: cool and dark around it, warm light on it
export const theme = {
  font: "ui-rounded, 'Avenir Next', 'Segoe UI', system-ui, sans-serif",
  colours: {
    background: "#1b2436",
    surface: "#26324a",
    text: "#f6f1e4",
    muted: "#b4bfd4",
    accent: "#ffb54a",
    highlight: "#ffe14d",
  },
  terrain: {
    grass: {
      ...{ fill: "#7fa845", line: "#4a5f2a", texture: "reeds", surface: "blades", other: "#8fb84e" },
      ...{ grows: ["reeds", "flowers"], bloom: ["#fff6d8", "#ffd95c", "#f4a8c8"] },
    },
    mud: {
      fill: "#8a7350",
      line: "#4d3d28",
      surface: "crust",
      other: "#6b5638",
      grows: ["tufts", "pebbles"],
    },
    flagstone: {
      ...{ fill: "#a7a9b0", line: "#5b5f6c", surface: "slabs", other: "#94a091" },
      grows: ["pebbles"],
    },
    rubble: { fill: "#8d8a88", line: "#4c4a4c", texture: "stones", surface: "cobbles", other: "#7a7068" },
    ash: {
      ...{ fill: "#6f6469", line: "#38303a", texture: "stones", surface: "crust", other: "#5c5560" },
      grows: ["pebbles"],
    },
    cinders: { fill: "#5a4548", line: "#2d2025", surface: "cobbles", other: "#7a4a3a", grows: ["stones"] },
    sand: { fill: "#d8b878", line: "#8b6a3e", surface: "drifted", other: "#c9a062", grows: ["pebbles"] },
    dunes: {
      ...{ fill: "#c59c5c", line: "#7c5a32", texture: "reeds", surface: "drifted", other: "#d8b47a" },
      grows: ["mounds", "tufts"],
    },
    spikes: { fill: "#5b4a42", line: "#d3d8de", texture: "barbs", surface: "crust" },
    grate: { fill: "#7d726b", line: "#33302f", texture: "plates", surface: "mesh" },
    snow: { fill: "#dfe8f2", line: "#8fa4bd", surface: "soft", other: "#c6d6ea" },
    drifts: { fill: "#c3d2e4", line: "#7d93b0", texture: "stones", surface: "soft", grows: ["mounds"] },
    ice: { fill: "#7fc4ea", line: "#3f7fb0", shiny: true, surface: "floes", other: "#a4dcf4" },
    spring: { fill: "#3fc7b4", line: "#d8fff2", texture: "ripples", shiny: true },
    moss: {
      ...{ fill: "#6f9a52", line: "#3f5c30", surface: "clumps", other: "#8a9a4a" },
      ...{ grows: ["tufts", "flowers"], bloom: ["#f2f6ff", "#c8b4f4"] },
    },
    heath: {
      ...{ fill: "#b7a552", line: "#6d5a34", texture: "reeds", surface: "clumps", other: "#a07a5c" },
      ...{ grows: ["tufts", "flowers", "pebbles"], bloom: ["#c878c8", "#e0a0dc", "#a868b8"] },
    },
    thicket: { fill: "#4f7d3c", line: "#2b4a22", texture: "branches", surface: "blades", grows: ["bushes"] },
    brambles: {
      ...{ fill: "#6b3a4c", line: "#2e1622", texture: "branches", surface: "blades", other: "#54402e" },
      grows: ["branches", "bushes"],
    },
    planks: { fill: "#a9793f", line: "#54371c", texture: "plates", surface: "boards" },
    splinters: { fill: "#6e4a2a", line: "#e2b878", texture: "branches", surface: "boards" },
    "moon-gate": { fill: "#5a3fd0", line: "#e6dcff", texture: "ripples", shiny: true },
    "sun-gate": { fill: "#e08a1e", line: "#fff2c4", texture: "ripples", shiny: true },
    "stream-east": { fill: "#2f7fae", line: "#e2f6ff", texture: "ripples", shiny: true },
    "stream-west": { fill: "#2f7fae", line: "#e2f6ff", texture: "ripples", shiny: true },
    "stream-up": { fill: "#2f7fae", line: "#e2f6ff", texture: "ripples", shiny: true },
    "stream-down": { fill: "#2f7fae", line: "#e2f6ff", texture: "ripples", shiny: true },
    crater: { fill: "#4d4146", line: "#ff9a4a", texture: "stones", surface: "cobbles" },
    lava: { fill: "#ff6a24", line: "#ffc04a", texture: "cracks", surface: "embers" },
    webs: { fill: "#6d6480", line: "#e4dcf2", texture: "branches" },
    graves: { fill: "#4f6b5c", line: "#a9d8c4", texture: "stones", surface: "clumps" },
    abyss: { fill: "#0c111c", line: "#05070c" },
  },
  factions: {
    humans: { colour: "#5c9bf0" },
    orcs: { colour: "#7cc04a" },
    darkelves: { colour: "#b983f2" },
    demons: { colour: "#ff6a4f" },
    dwarves: { colour: "#f0a93c" },
    necromancers: { colour: "#48cdb6" },
  },
} satisfies Theme;
