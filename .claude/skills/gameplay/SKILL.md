---
name: gameplay
description: Rules and AI of Herotactics – commands, battle, world map, cities, tide, visibility, saves, battle and strategy AI. Use for any change under src/core/ or src/ai/, for a new ability, rule or rule module, a rule bug, or a replay that no longer matches.
---

# Rules and AI

Read first: ARCHITECTURE §5 for rules, §6 for AI; the matching GAME_DESIGN section (battle 6, world 4, heroes 5). Then grep for the
command or ability instead of opening whole folders.

## New rule or command
1. Rule missing or unclear in GAME_DESIGN? Suggest one, ask if it changes how the game feels, write it down there.
2. Write the test first, with a small state from `test/fixtures/` (build variants with helpers, don't copy large states).
3. Add the variant to `Command` and `GameEvent`; let the compiler show the places that need it.
4. Implement in `core/<area>/`. `apply` never changes its input. Illegal → `{ ok: false, reason }`, no exception.
5. `legalCommands` must offer it, or the AI will never use it.
6. Events carry everything the display needs (from, to, amount). The view must not compute rules.

## New ability
In `core/battle/abilities.ts`: target selection, effect, events. Check whether two existing abilities combined would do.
Always test: board edge, occupied hex, water, height difference, own squad, squad that dies on the way.

## New rule module, trait or victory condition
Catalogues and hooks: ARCHITECTURE §7.2. Neutral name, values from the story, state under `state.modules.<name>`, a `forecast` for the AI.
Ask: could a completely different story use it too? If not, cut it differently. Test with `mini` and with values that
the current story does not use.

## AI
- Only through `viewFor` and commands. Budget in evaluated states, never in time. Ties broken through `core/rng.ts`.
- Fill in `reason` on every world command.
- Bad move? Turn the situation into a fixture and a test ("does not walk into the flood") first, then adjust the weights.
- Weights come from the story, no special cases by faction id in the code.

## Bugs
Get a replay or state → smallest fixture that shows it → failing test → fix. Don't guess from the description.

## Saves and replays
State shape changed → raise `saveVersion`, write a migration, keep an old save as a fixture. A replay differs: intended
rule change → record again and say so in the commit; otherwise it is a bug.

## Delegate (rules: skill `session-start`)
To `builder`: more test cases after the first one stands, fixture variants, renames across files. Never rules, AI or migrations.

## Check
One test file while working, then `npm run check`. See a battle: `npm run battle -- <fixture>`. Changed strength or AI:
`npm run sim -- --battles 200`, before and after. Exists from Phase 2.
