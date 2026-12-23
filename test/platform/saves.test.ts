import assert from "node:assert/strict";
import { test } from "node:test";
import { pack, unpack } from "../../src/platform/packing.ts";
import { GAMES, type SaveInfo, type SaveKind, surplus } from "../../src/platform/saveList.ts";

const save = (game: string, kind: SaveKind, time: number): SaveInfo => ({
  id: `${game}.${kind}.${time}`,
  game,
  kind,
  story: "mini",
  world: "yard",
  faction: "amber",
  day: time,
  time,
});
const times = (count: number, from = 0) => Array.from({ length: count }, (_, index) => from + index);

test("of a game the last ten mornings and the last three battles stay, and everything kept by hand", () => {
  const infos = [
    save("a", "running", 99),
    ...times(12).map((time) => save("a", "day", time)),
    ...times(4).map((time) => save("a", "battle", time)),
    ...times(20).map((time) => save("a", "manual", time)),
  ];
  assert.deepEqual(surplus(infos).sort(), ["a.battle.0", "a.day.0", "a.day.1"]);
});

test("the games played longest ago lose their automatic saves, never the others", () => {
  const infos = times(GAMES + 1).flatMap((game) => [
    save(`g${game}`, "running", game * 10),
    save(`g${game}`, "manual", game * 10),
  ]);
  assert.deepEqual(surplus(infos), ["g0.running.0"]);
});

test("a packed text comes back as it was, and is smaller", async () => {
  const text = "Tiefenvölker ".repeat(200);
  const packed = await pack(text);
  assert.ok(packed.byteLength < 200);
  assert.equal(await unpack(packed), text);
});
