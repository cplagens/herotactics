# Assets by others

Everything in this repository that was not made for it, with source and license. Nothing goes in without a line here.

| What | Where | From | License |
|---|---|---|---|
| Figures, weapons and movements: *KayKit – Character Pack: Adventurers* 1.0 | parts of it in `stories/arena/look/kit.bin` | Kay Lousberg, www.kaylousberg.com, github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | CC0 1.0 |
| Skeletons and their weapons: *KayKit – Character Pack: Skeletons* 1.0 | the same file | Kay Lousberg, github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 | CC0 1.0 |
| Barrels, crates, walls, pillars: *KayKit – Dungeon Remastered* 1.0 | the same file | Kay Lousberg, github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 | CC0 1.0 |

**Changed:** textures became one colour per corner, and `stories/arena/look/models.ts` paints and combines the parts anew. Orcs, dark elves, demons and dwarves
are our own combinations with additions of our own (tusks, ears, horns, tails, beards).

**To pack the file again:** clone the three repositories into one folder, then `npm run models -- --from <folder>` (`scripts/build/models.mjs`).
