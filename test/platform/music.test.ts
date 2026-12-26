import assert from "node:assert/strict";
import { test } from "node:test";
import { createJukebox, type Piece } from "../../src/platform/music.ts";

const a: Piece = { url: "a", loud: 1 };
const b: Piece = { url: "b", loud: 1 };

function listen() {
  const heard: string[] = [];
  const ends: ((failed: boolean) => void)[] = [];
  const jukebox = createJukebox(({ url }, onEnd) => {
    heard.push(url);
    ends.push(onEnd);
    return { stop: () => heard.push(`-${url}`) };
  });
  return { ...jukebox, heard, end: (index: number, failed = false) => ends[index]?.(failed) };
}

test("pieces follow each other in turn", () => {
  const { play, heard, end } = listen();
  play([a, b]);
  end(0);
  end(1);
  assert.deepEqual(heard, ["a", "b", "a"]);
});

test("asked for the same again, the music goes on", () => {
  const { play, heard } = listen();
  play([a]);
  play([a]);
  assert.deepEqual(heard, ["a"]);
});

test("another choice ends the piece, and its end no longer matters", () => {
  const { play, heard, end } = listen();
  play([a]);
  play([b]);
  end(0);
  play([]);
  assert.deepEqual(heard, ["a", "-a", "b", "-b"]);
});

test("what cannot be loaded is left out, and nobody asks for ever", () => {
  const { play, heard, end } = listen();
  play([a, b]);
  end(0, true);
  end(1);
  end(2, true);
  end(3, true);
  assert.deepEqual(heard, ["a", "b", "a", "b"]);
  // Another screen may try again
  play([a, b]);
  assert.equal(heard.length, 5);
});
