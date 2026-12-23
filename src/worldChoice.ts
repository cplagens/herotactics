// What the choice of the player on the world map means: one answer for the map and the panel. Belongs to the entry
// point, like world.ts.
import type { Command } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import { heroPath } from "./core/world/move.ts";
import type { Hero } from "./core/world/state.ts";
import { knowsHow } from "./handHint.ts";
import type { SessionView } from "./session/session.ts";
import type { StoryPack } from "./story/types.ts";
import type { WorldInfo } from "./ui/world/worldInfo.ts";
import type { WorldPicture } from "./view/game.ts";
import { reachToday, type WorldGround, wayOf } from "./worldPicture.ts";

export type Reading = {
  readonly info: WorldInfo;
  readonly picture: WorldPicture;
  /** What a second tap does. */
  readonly go: Command | null;
};

export function readChoice(
  story: StoryPack,
  { active, viewer, state: { world } }: SessionView,
  ground: WorldGround & Pick<WorldPicture, "coast">,
  /** Something is still moving: nothing can be chosen. */
  playing: boolean,
  /** The one the player commands right now. */
  hero: Hero | null,
  chosen: Hex | null,
  /** The hero is being carried there. */
  carried = false,
): Reading {
  if (!world) throw new Error("The session has no world");
  const calm = {
    ...ground,
    active: active === viewer ? (hero?.id ?? null) : null,
    reach: [],
    chosen: null,
    way: null,
  };
  const only = (info: WorldInfo): Reading => ({ info, picture: calm, go: null });
  if (active === null) return only({ kind: "over" });
  if (active !== viewer) return only({ kind: "waiting" });
  if (playing) return only(hero ? { kind: "hero", hero, known: knowsHow() } : { kind: "waiting" });
  const away = world.away.find((one) => one.hero.faction === viewer);
  if (!hero) return only(away ? { kind: "away", away } : { kind: "waiting" });
  const picture = { ...calm, reach: reachToday(story, world, hero) };
  if (!chosen || sameHex(chosen, hero.hex))
    return { info: { kind: "hero", hero, known: knowsHow() }, picture, go: null };
  const path = heroPath(story, world, hero, chosen);
  if (!path) {
    const info: WorldInfo = { kind: "hex", hex: chosen, days: null, refusal: "noWay", by: null };
    return { info, picture: { ...picture, chosen }, go: null };
  }
  const { way, days } = wayOf(story, world, hero, path.hexes);
  const tired = (way?.today ?? 0) < 2;
  return {
    info: {
      kind: "hex",
      hex: chosen,
      days,
      refusal: tired ? "noMoves" : null,
      by: tired ? null : carried ? "drop" : "tap",
    },
    picture: { ...picture, chosen, way },
    go: tired ? null : { type: "moveHero", hero: hero.id, path: path.hexes },
  };
}
