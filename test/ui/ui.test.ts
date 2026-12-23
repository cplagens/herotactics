import assert from "node:assert/strict";
import { test } from "node:test";
import { opponentFrom, opponentName } from "../../src/ui/battle/setupScreen.ts";
import { describeField } from "../../src/ui/fieldPanel.ts";
import {
  isSaves,
  saveFrom,
  saveHash,
  savesHash,
  storyFrom,
  storyHash,
  worldFrom,
  worldHash,
} from "../../src/ui/route.ts";
import { gamesOf, type SaveEntry } from "../../src/ui/savesScreen.ts";
import { themeVars } from "../../src/ui/theme.ts";
import { worldEventText } from "../../src/ui/world/worldEventText.ts";
import mini from "../fixtures/stories/mini/story.ts";

const hex = { q: 0, r: 0 };

test("describes a hex in the words of the story", () => {
  assert.deepEqual(describeField(mini, { hex, terrain: "rubble", height: 1 }), {
    name: "Rubble",
    facts: ["Height 1", "Movement cost 2"],
  });
  assert.deepEqual(describeField(mini, { hex, terrain: "bulkhead", height: 0 }).facts[1], "Impassable");
});

test("the address names the story", () => {
  assert.equal(storyFrom(storyHash("a-b.c")), "a-b.c");
  assert.equal(storyFrom(""), null);
  assert.equal(storyFrom("#"), null);
});

test("a theme becomes CSS variables", () => {
  const vars = themeVars(mini.look.theme);
  assert.equal(vars["--accent"], mini.look.theme.colours.accent);
  assert.equal(vars["--font"], mini.look.theme.font);
});

test("the level before a battle: remembered, and named by the story if it wants to", () => {
  assert.deepEqual(["hard", "human", "nonsense", null].map(opponentFrom), [
    "hard",
    "human",
    "normal",
    "normal",
  ]);
  assert.equal(opponentName(mini, "easy"), "Easy");
  assert.equal(opponentName({ texts: { en: { "difficulty.easy": "Drizzle" } } }, "easy"), "Drizzle");
});

test("the address names a world, and events of the map become lines", () => {
  const hash = worldHash("a", "b-c");
  assert.deepEqual([storyFrom(hash), worldFrom(hash), worldFrom(storyHash("a"))], ["a", "b-c", null]);
  const taken = { type: "outpostTaken", faction: "amber", outpost: "vault", hex } as const;
  assert.equal(worldEventText(mini, taken, "amber"), "Taken: Vault");
  assert.equal(worldEventText(mini, taken, "violet"), "Amber crew has taken: Vault");
});

test("saves have an address, and stand together by game", () => {
  const hash = saveHash("a", "x1.running");
  assert.deepEqual([storyFrom(hash), saveFrom(hash), isSaves(hash)], ["a", "x1.running", false]);
  assert.deepEqual([isSaves(savesHash("a")), saveFrom(savesHash("a"))], [true, null]);
  const save = (game: string, kind: SaveEntry["kind"]): SaveEntry => ({
    ...{ id: `${game}.${kind}`, game, kind },
    ...{ world: "yard", faction: "amber", day: 1, time: 0 },
  });
  const entries = [save("b", "day"), save("a", "day"), save("b", "manual"), save("b", "running")];
  assert.deepEqual(
    gamesOf(entries).map((game) => game.map(({ id }) => id)),
    [["b.running", "b.manual", "b.day"], ["a.day"]],
  );
});
