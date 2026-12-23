import type { Theme } from "../../../src/story/types.ts";

// An old nautical chart: ink on paper, one signal colour per faction
export const theme = {
  font: "Georgia, 'Times New Roman', serif",
  colours: {
    background: "#e9dfc7",
    surface: "#f6efdd",
    text: "#2b2a33",
    muted: "#625c50",
    accent: "#8a3b1e",
    // A signal flag: the one bright yellow on the chart
    highlight: "#ffc21a",
  },
  terrain: {
    salt: { fill: "#f3eee0", line: "#b9ae94", texture: "cracks" },
    sand: { fill: "#e3cf9f", line: "#a98f58", texture: "ripples" },
    coral: { fill: "#dba491", line: "#96543f", texture: "branches" },
    reef: { fill: "#a9a08c", line: "#5f5848", texture: "stones" },
    silt: { fill: "#a8b39a", line: "#66735a", texture: "reeds" },
    shallows: { fill: "#8fb6bd", line: "#4b7580", texture: "waves" },
    trench: { fill: "#3f5566", line: "#22313d", texture: "waves" },
  },
  factions: {
    league: { colour: "#a8321f" },
    deepfolk: { colour: "#12677a" },
    saltorder: { colour: "#5a4687" },
    drowned: { colour: "#5f6a2c" },
  },
} satisfies Theme;
