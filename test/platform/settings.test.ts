import assert from "node:assert/strict";
import { test } from "node:test";
import { chosenSpeed, chosenVolume } from "../../src/platform/settings.ts";

test("figures move at full speed, until somebody has chosen another one or the device asks for calm", () => {
  let stored: string | null = null;
  let calm = false;
  const define = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true });
  define("localStorage", { getItem: () => stored });
  define("matchMedia", () => ({ matches: calm }));
  assert.equal(chosenSpeed(), 1);
  calm = true;
  assert.equal(chosenSpeed(), 0);
  stored = "0.5";
  assert.equal(chosenSpeed(), 0.5);
});

test("a volume is as loud as the story asks for, until somebody has chosen another one", () => {
  const stored = new Map<string, string>();
  const storage = { getItem: (key: string) => stored.get(key) ?? null };
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  assert.equal(chosenVolume("musicVolume"), 100);
  for (const [text, volume] of Object.entries({
    "0": 0,
    "60": 60,
    "150": 150,
    "": 100,
    loud: 100,
    "-5": 100,
  })) {
    stored.set("herotactics-musicVolume", text);
    assert.equal(chosenVolume("musicVolume"), volume);
  }
  assert.equal(chosenVolume("soundVolume"), 100);
});
