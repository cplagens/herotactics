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
    grass: { fill: "#7fa845", line: "#4a5f2a", texture: "reeds" },
    mud: { fill: "#8a7350", line: "#4d3d28" },
    flagstone: { fill: "#a7a9b0", line: "#5b5f6c" },
    rubble: { fill: "#8d8a88", line: "#4c4a4c", texture: "stones" },
    ash: { fill: "#6f6469", line: "#38303a", texture: "stones" },
    cinders: { fill: "#5a4548", line: "#2d2025" },
    sand: { fill: "#d8b878", line: "#8b6a3e" },
    dunes: { fill: "#c59c5c", line: "#7c5a32", texture: "reeds" },
    spikes: { fill: "#5b4a42", line: "#d3d8de", texture: "barbs" },
    grate: { fill: "#7d726b", line: "#33302f", texture: "plates" },
    snow: { fill: "#dfe8f2", line: "#8fa4bd" },
    drifts: { fill: "#c3d2e4", line: "#7d93b0", texture: "stones" },
    ice: { fill: "#7fc4ea", line: "#3f7fb0", shiny: true },
    spring: { fill: "#3fc7b4", line: "#d8fff2", texture: "ripples", shiny: true },
    moss: { fill: "#6f9a52", line: "#3f5c30" },
    thicket: { fill: "#4f7d3c", line: "#2b4a22", texture: "branches" },
    lava: { fill: "#d9481c", line: "#ffc04a", texture: "cracks" },
    webs: { fill: "#6d6480", line: "#e4dcf2", texture: "branches" },
    graves: { fill: "#4f6b5c", line: "#a9d8c4", texture: "stones" },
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
