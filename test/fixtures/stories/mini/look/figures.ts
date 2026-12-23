import type { StoryLook } from "../../../../../src/story/types.ts";

// One unit with a figure, all others are tokens with letters. It uses every shape once
export const figures = {
  "unit.welder": {
    bones: { body: { at: [0, 0, 10] }, arm: { parent: "body", at: [0, 7, 10] } },
    weapon: ["arm"],
    parts: [
      { shape: "box", bone: "body", paint: "faction", at: [0, 0, 6], size: [5, 6, 8] },
      { shape: "ball", bone: "body", paint: "#c8d0e0", at: [0, 0, 19], size: [5, 5, 5] },
      { shape: "limb", bone: "arm", paint: "#8891a8", from: [0, 0, 0], to: [8, 0, -4], width: [2.5, 1.5] },
      {
        shape: "plate",
        bone: "arm",
        paint: "#ffd34d",
        points: [
          [8, 0, -7],
          [8, 0, -1],
          [16, 0, -4],
        ],
      },
      { shape: "tube", paint: "#5a6178", from: [0, 0, 0], to: [0, 0, 8], width: [7, 5] },
    ],
    clips: {
      idle: {
        duration: 2000,
        tracks: {
          body: [
            { time: 0, shift: [0, 0, 0] },
            { time: 0.5, shift: [0, 0, 2] },
            { time: 1, shift: [0, 0, 0] },
          ],
        },
      },
      strike: {
        tracks: {
          arm: [
            { time: 0, turn: [0, 0, 0] },
            { time: 0.35, turn: [0, 40, 0] },
            { time: 1, turn: [0, 0, 0] },
          ],
        },
      },
    },
  },
} satisfies StoryLook["figures"];
