---
name: content
description: Content and balance of Herotactics – units, factions, buildings, spells, events, maps, story texts, difficulty values. Use for any change under src/content/, for "neue Einheit", "neue Fraktion", "Balance", "zu stark", "zu schwach", "Event", "Karte", "Kampagne".
---

# Content and balance

Read: the faction row in GAME_DESIGN §3 and one existing neighbour as a pattern (`grep -n -A12 "league.harpooner" src/content/`), not
the whole file.

## New unit, building or spell
1. **One sentence first:** which decision does it give the player that they didn't have before? No answer → leave it out.
2. Entry with `satisfies UnitDef` (etc.). Id `<faction>.<name>`, English, permanent.
3. Combine existing abilities. A new one is needed → skill `gameplay`.
4. Name and description in `i18n/en.ts` and `de.ts`. German names from GAME_DESIGN. Description: effect with numbers, one sentence,
   then at most one of flavour.
5. Connect it: `evolvesTo`, building that unlocks it, AI weight if it plays unusually.

## New faction
Order: signature mechanic (skill `gameplay`) → 4 tier-1 units → a battle against both existing factions → buildings → AI weights → texts.
One session per step.

## Balance
1. Measure before changing: `npm run sim -- --battles 200`. Targets in ARCHITECTURE §13.
2. Change **one** value, at most about 10–15 %, measure again. Numbers of both runs go into the commit.
3. Cost before strength, strength before new rules.
4. Win rates say nothing about fun. A unit that is never chosen or always chosen is a problem even at 50 %.

## Story and events
- World, tone and secret: GAME_DESIGN §2. Nobody is simply evil. Only the campaign reveals the secret, never a random event.
- Event: 2–4 sentences, 2–3 choices, consequences visible before the choice or fairly hinted at. Never "guess wrong, lose the hero".
- Write German and English separately and naturally, not word for word.
- Own names and ideas only, nothing taken from HOMM or Disciples.

## Check
`npm run check` (references, translations, value ranges).
