# What if we used Unity?

An open look at the question, asked by the maintainer on 2026-12-25. ARCHITECTURE §2 says "reconsider if 3D is wanted". It is wanted now, so
the old answer ("far too heavy for 2D") no longer counts. **Decided on the same day: we stay with three.js (D46), steps in
`docs/LOOK.md`.** The rest stays as it was written, for the day the question comes back.

## 1. Short answer

**Unity would make a more beautiful game possible, but it would not make this game more beautiful by itself.** What the Arena lacks today is
mostly light, material, effects and more detailed models. Most of that can be had with three.js too. Unity's real advantages are its editor,
its animation system and its asset store.

The price is high: about 20,000 lines of program would be written anew, the link that anyone can open would practically go, and an
agent could check much less on its own.

**Recommendation:** stay, spend one package on the look (§5, step 1), and make an Android app from the same code (step 2). If the look still
disappoints after that, build one battle in Unity as a test (step 3) and compare the two on the phone. Then decide with pictures instead of opinions.

## 2. What it would do to the graphics

What the Arena does today: one sun with shadows, a rim light and a sky light; models with one colour per corner instead of textures; no reflections, no
glow, no contact shadows, simple balls and rings as explosions.

| | three.js today | three.js, if we work on it | Unity (URP) |
|---|---|---|---|
| Light and shadow | One sun, hard limits | Surroundings that light the figures, soft contact shadows | The same, plus light baked in advance, set up in an editor |
| Material | Colours only | The original textures of the kit, metal that shines | The same, plus shaders built without code |
| Glow, colour mood, depth blur | None | Available as ready-made passes, each costs frame rate on a phone | Built in, better tuned for phones |
| Effects (fire, smoke, magic) | Written by hand | Particles, but every effect is code | **Clear advantage:** particle editor and thousands of finished effects |
| Animation | One clip after the other, short blend | Clips for upper and lower body at once | **Clear advantage:** state machines, layers, feet that find the ground |
| Models | Free kits, put together by us | Any glTF model | The same, plus the asset store |
| Camera work | By hand | By hand | **Advantage:** Cinemachine, cuts for critical blows |

**The honest core:** a style comes from choices, and somebody has to make them. Unity shortens the way from choice to picture for a person
who works in the editor. For an agent that writes files, that advantage shrinks a lot.

**Asset store:** its licence generally does not allow the files to be published, and our repository is public. Bought models would need a private place, and
others could no longer build the game. Free CC0 models work with both engines.

## 3. What it would do to the game

| Part | Size today | With Unity |
|---|---|---|
| Rules and AI (`core`, `ai`, `session`) | 7,700 lines | Rewritten in C#. The design and the test cases carry over, the code does not. The random numbers have to match exactly, or old saves break |
| Display (`view`, `view3d`) | 6,000 lines | Thrown away and built anew |
| Menus and texts (`ui`, `i18n`) | 5,000 lines of HTML | Built anew in UI Toolkit. Screen readers, text size and keyboard were free in the browser and would be our work |
| Stories | 7,100 lines of data | Kept as JSON exports, if we write a loader. Looks have to be described anew |
| Tests and tools | 11,800 lines | Rules tests rewritten; `npm run battle`, `ladder`, `sim` need a C# console program next to Unity |
| Saves of players | – | Lost, or a one-time import |

**For the feel of the game** little would change: turn-based battles on hexes do not need a stronger engine. What you like about the battles since
v0.16.0 came from rules, boards and obstacles. During the rewrite none of that would grow.

**What would get better for players:** steadier frame rate with many figures and effects, vibration, richer effects, faster start of an installed app.
**What would get worse:** trying it by link, updates within a minute, the size (a few megabytes today, several times that with Unity).

## 4. What it would do to the work

- **Speed of trying:** `npm run check` and a look at a battle in a headless browser take seconds here. Unity opens a project, imports and
  compiles first; every round takes longer.
- **Agent work:** scenes and prefabs are files that a tool should change, not a text editor. Unity has a command line for builds [1], but its strength, the
  editor, is made for hands and eyes. More work would move to the maintainer.
- **Open source:** the engine is closed. Personal is free below 200,000 USD of revenue and funding in twelve months [2], and Unity lists the splash screen as optional
  since version 6 [3]. Everyone who wants to build the game needs an account.
- **Browser:** Unity can still build for the web and names iOS Safari 15 and Chrome 58 on Android as supported [4]. Its roadmap warns that weaker phones with little memory
  may be left out [5]. "Unity, but still by link" is therefore the weakest of all combinations.
- **Trust:** the fee per installation of 2023 was withdrawn, but it showed that terms can change.

## 5. Ways forward

| Way | Look | Effort | Risk |
|---|---|---|---|
| **A. Stay and improve the look** | Clearly better than today | Small | None, every step can be taken back |
| **B. A plus an Android app from the same code** (Capacitor) | As A | Small | Low |
| **C. Unity shows, TypeScript decides:** our rules run inside Unity in a JavaScript engine | Like Unity | Large | High: two worlds to keep in step, untested by us |
| **D. Everything in Unity** | Best, if somebody designs in the editor | Very large | High: a long stretch in which nothing new can be played |
| **E. Godot instead of Unity** | Between A and D | Very large | Medium: open source, scenes as readable text files, better suited to agents and to a public repository |

1. **Look package** in three.js: light from the surroundings, contact shadows, the original textures, glow for magic and fire, particles, a hit that
   stops time for a moment. Measured on the phone, with a switch for weaker ones.
2. **Android app:** put `dist/` into Capacitor. Android Studio and the SDK are already on the maintainer's Mac.
   - Gains: icon and full screen without the browser, saves that no browser deletes, vibration. Not faster: it draws with the same engine as Chrome.
   - Own phone: install by cable, no account needed.
   - Others: from 2027 Google wants to know the developer of every app on certified devices worldwide. There is a free account for hobbyists, up to 20 devices [6].
   - Play Store: new personal accounts have to test with 12 people for 14 days first [7].
3. **Only if step 1 disappoints:** one battle in Unity as a throw-away test: same board, same six figures, no rules, moves played from a recorded battle. The same in Godot
   costs little more. Then compare on the phone.

## 6. When Unity would be the right choice

- The maintainer enjoys working in an editor, or an artist joins.
- The game shall be sold in stores, and the link no longer matters.
- Battles shall become scenes: close-ups, tall landscapes, hundreds of figures.
- After step 1 the picture is still not good enough, **and** the test in step 3 is clearly better on the same phone.

If two of these are true, a switch deserves a serious plan. Then early: every new story and every new screen makes it dearer.

## 7. What is not certain

- "Better tuned for phones" and the size of a Unity app come from general knowledge. We have measured neither with our own scene.
- Way C has not been tried. Whether the AI is fast enough in a JavaScript engine inside Unity is open.
- How today's Arena runs on the maintainer's phone is still unknown (switch "Messwerte" on the title screen). That number matters more than any table here.

## Sources

Read on 2026-12-25 as search results, not every page in full.

1. [Unity: CI/CD with the Unity CLI](https://unity.com/blog/cicd-made-easier-with-unity-cli)
2. [Unity Personal](https://unity.com/en/products/unity-personal)
3. [Unity: changes to plans and pricing](https://unity.com/products/pricing-updates)
4. [Unity manual: web browser compatibility](https://docs.unity3d.com/Manual/webgl-browsercompatibility.html)
5. [Unity roadmap: web on mobile browsers](https://activation.unity3d.com/roadmap/415-web-mobile-browser-support)
6. [Android developer verification](https://developer.android.com/developer-verification/guides)
7. [Google Play: testing requirements for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
