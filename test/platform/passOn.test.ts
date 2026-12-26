import assert from "node:assert/strict";
import { test } from "node:test";
import { passOn, type Sharer } from "../../src/platform/passOn.ts";

const data = { title: "A game", text: "Try it", url: "https://example.org/" };

function browser(share: Error | "works" | null, copy: Error | "works" | null) {
  const calls: string[] = [];
  const act = (name: string, result: Error | "works") => async () => {
    calls.push(name);
    if (result !== "works") throw result;
  };
  const sharer: Sharer = {
    ...(share ? { share: act("share", share) } : {}),
    ...(copy ? { clipboard: { writeText: act("copy", copy) } } : {}),
  };
  return { sharer, calls };
}

test("shares where the browser can, and copies the link where it cannot", async () => {
  const phone = browser("works", "works");
  assert.equal(await passOn(data, phone.sharer), "shared");
  assert.deepEqual(phone.calls, ["share"]);
  assert.equal(await passOn(data, browser(null, "works").sharer), "copied");
});

test("a text of its own can be copied instead of the link", async () => {
  const copied: string[] = [];
  const clipboard = { writeText: async (text: string) => void copied.push(text) };
  assert.equal(await passOn({ ...data, copy: "Try it https://example.org/" }, { clipboard }), "copied");
  assert.deepEqual(copied, ["Try it https://example.org/"]);
});

test("whoever changes their mind gets nothing copied", async () => {
  const { sharer, calls } = browser(new DOMException("", "AbortError"), "works");
  assert.equal(await passOn(data, sharer), "dismissed");
  assert.deepEqual(calls, ["share"]);
});

test("copies if sharing is forbidden, and says so if nothing works", async () => {
  const forbidden = new DOMException("", "NotAllowedError");
  assert.equal(await passOn(data, browser(forbidden, "works").sharer), "copied");
  assert.equal(await passOn(data, browser(forbidden, forbidden).sharer), "failed");
  assert.equal(await passOn(data, browser(null, null).sharer), "failed");
});
