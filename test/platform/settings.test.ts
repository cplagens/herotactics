import assert from "node:assert/strict";
import { test } from "node:test";
import { chosenVolume, usualSpeed } from "../../src/platform/settings.ts";

test("figures begin at half speed on a computer and at full speed on a phone, however it is held", () => {
  assert.equal(usualSpeed(390), 1);
  assert.equal(usualSpeed(860), 0.5);
  assert.equal(usualSpeed(2160), 0.5);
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
