// What the built game contains. Code that is switched off stays in the repository and keeps its tests.

/** Games on a world map. Off since 0.32.0: the maintainer wants nothing but battles for now (ARCHITECTURE §15, D83). */
export const WORLDS = false;

/** Stories that rest: in the repository with their tests, and on the dev server, but not in the built game (D87). */
export const RESTING = ["great-ebb"];

/** Whether a story of the built game needs drawn boards or maps. Off: Phaser is not in the build (D87). */
export const DRAWN = false;
