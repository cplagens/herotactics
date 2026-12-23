---
name: frontend
description: Display and controls of Herotactics – Phaser scenes, animation, HTML menus, HUD, texts, touch and keyboard, accessibility, SVG artwork. Use for any change under src/view/, src/ui/ or src/i18n/, for "Oberfläche", "Menü", "Animation", "Grafik", "Icon".
---

# Display and controls

Map and board → Phaser in `src/view/`. Everything with text or buttons → HTML in `src/ui/`. When in doubt, HTML.
Read: ARCHITECTURE §11, for artwork §7.3 and the "Look" section in `docs/stories/<id>.md`.

**The display knows no story.** Images through `look` keys, colours and fonts through the theme, names of resources and units from the pack.
It has to work with `mini` as well.

## Phaser
- Version 4. Much knowledge online and from training is about version 3: grep `node_modules/phaser/skills/<topic>/SKILL.md` before
  using an API you are not sure about (`cameras`, `tilemaps`, `input-keyboard-mouse-touch`, `tweens`, `filters-and-postfx`,
  `v3-to-v4-migration`).
- Scenes only show the state and send commands. No rules: whether something is allowed is up to `legalCommands`, damage previews come from
  `apply` on a copy.
- Animations are played by the `director` from events. Every one can be skipped, and the display then matches the state.
- Hex ↔ pixel only through the one helper in `src/view/`. Clean up in `shutdown`.

## HTML
- `el(tag, props, ...children)`, text through `textContent`. Real `button`, `dialog`, `label` elements.
- Colours, spacing only as CSS variables. Touch targets ≥ 44 px, visible focus.
- Nothing works only by hovering. Touch: first tap shows, second confirms; figures can also be carried.
- Room belongs to the map: a new button must be needed every turn, otherwise it goes into the menu (`src/ui/menu.ts`).

## Text
Menus: key in `src/i18n/en.ts` and `de.ts`, story texts: in the pack (grep the prefix, append to the group). Buttons ≤ 20 characters. Address the player with "du".
Error messages say what to do, not just what is wrong.

## Artwork
In the style of the story, stored in `stories/<id>/look/`. Prefer SVG, clear silhouette at 48 px. `viewBox` set, no text, no embedded images, ≤ 8 KB.
Faction recognizable by shape too, not just by colour. Third-party material: line in `docs/ASSETS.md` first.

## Delegate (rules: skill `session-start`)
To `builder`: moving texts to `t()` keys, further menus after an existing one. Never scenes, `director`, theme or artwork.

## Check
`npm run check`. Look changed: one `npm run shot` with a fixture (theme code changed: one per story), phone landscape width (844), read the picture once.
Behaviour: test with a fixture instead of clicking through. Changed the service worker or build: test offline reload.
