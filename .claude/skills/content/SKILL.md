---
name: content
description: Story packs and balance of Herotactics – new stories, factions, units, buildings, spells, events, maps, texts, theme values. Use for any change under stories/, for "neue Story", "neue Einheit", "neue Fraktion", "Balance", "zu stark", "zu schwach", "Event", "Karte", "Kampagne".
---

# Story packs and balance

A pack is **data only** (ARCHITECTURE §7.1). Read: the matching section in `docs/stories/<id>.md` and one existing neighbour as a pattern
(`grep -rn -A12 "league.harpooner" stories/great-ebb/factions/`), not the whole file. Never change two stories in one task.

## New story
One session per step:
1. `docs/stories/<id>.md` with the maintainer: premise, 2–3 factions and their contrast, modules, resources with roles, look. What is
   fixed: GAME_DESIGN §3.
2. Compare with the catalogues (ARCHITECTURE §7.2). Something is missing → generic block through skill `gameplay`, before the content.
3. Pack skeleton: `story.ts`, resources, terrain, `theme.ts`, one small map. It has to start, with neutral tokens.
4. Faction by faction (below), then events and campaign, artwork last.

## New unit, building or spell
1. **One sentence first:** which decision does it give the player that they didn't have before? No answer → leave it out.
2. Entry with `satisfies UnitDef` (etc.). Id `<faction>.<name>`, English, permanent.
3. Combine existing abilities. A new one is needed → skill `gameplay`.
4. Name and description in the pack's `texts/en.ts` and `de.ts`. Names from the story document. Description: effect with numbers, one sentence,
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
- World and tone: the story document. Secrets marked there are revealed only by the campaign, never by a random event.
- Event: 2–4 sentences, 2–3 choices, consequences visible before the choice or fairly hinted at. Never "guess wrong, lose the hero".
- Write German and English separately and naturally, not word for word.
- Own names and ideas only, nothing taken from HOMM or Disciples.

## Delegate (rules: skill `session-start`)
To `builder`: entries for units, buildings and spells whose decision, id and values are fixed, once one neighbour exists as a pattern.
Never balance, story documents, events or flavour texts.

## Check
`npm run check` (includes `check-stories`: references, texts, value ranges, images).
