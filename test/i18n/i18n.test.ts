import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { de } from "../../src/i18n/de.ts";
import { en } from "../../src/i18n/en.ts";
import { chooseLanguage, localized, setLanguage, storyText, t } from "../../src/i18n/i18n.ts";

afterEach(() => setLanguage("en"));

test("both languages fill the same gaps", () => {
  const gaps = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(en) as (keyof typeof en)[])
    assert.deepEqual(gaps(de[key]), gaps(en[key]), key);
});

test("t speaks the chosen language and fills gaps", () => {
  assert.equal(t("field.height", { height: 0 }), "Height 0");
  setLanguage("de");
  assert.equal(t("field.height", { height: 2 }), "Höhe 2");
});

test("takes the first language it knows, otherwise English", () => {
  assert.equal(chooseLanguage([null, "fr", "de-AT", "en"]), "de");
  assert.equal(chooseLanguage(["fr"]), "en");
});

test("story texts fall back to English, then to the key", () => {
  setLanguage("de");
  const texts = { en: { a: "A", b: "B" }, de: { a: "Ä" } };
  assert.deepEqual(
    ["a", "b", "c"].map((key) => storyText(texts, key)),
    ["Ä", "B", "c"],
  );
  assert.equal(localized({ en: "only" }), "only");
});
