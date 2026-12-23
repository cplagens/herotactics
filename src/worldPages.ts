// The pages that lie over the world map: cities, hero, and what the hero has found. Only one is open at a time.
// Belongs to the entry point, like world.ts.
import { type Hex, sameHex } from "./core/hex.ts";
import type { FactionId } from "./core/state.ts";
import type { WorldCommand } from "./core/world/commands.ts";
import type { City, Hero, WorldState } from "./core/world/state.ts";
import type { StoryPack } from "./story/types.ts";
import { cityScreen } from "./ui/world/cityScreen.ts";
import { findScreen } from "./ui/world/findScreen.ts";
import { heroScreen } from "./ui/world/heroScreen.ts";
import type { UnitPicture } from "./ui/world/worldInfo.ts";

export type WorldPages = {
  readonly elements: readonly HTMLElement[];
  readonly open: (page: "city" | "hero" | "find") => void;
  /** Opens the city on one of these hexes, the first that is one, otherwise the one seen last. */
  readonly openCity: (...wishes: readonly (Hex | null | undefined)[]) => void;
  /** Shows the open page as things are now. */
  readonly draw: () => void;
  /** The city that is open, or was the last time. Null: the player has none. */
  readonly home: () => City | null;
};

export function worldPages(
  story: StoryPack,
  picture: UnitPicture,
  faction: FactionId,
  now: { readonly world: () => WorldState; readonly hero: () => Hero | null },
  onCommand: (command: WorldCommand) => void,
): WorldPages {
  let page: "city" | "hero" | "find" | null = null;
  let place: Hex | null = null;
  const close = () => {
    page = null;
  };
  const homes = (): City[] => now.world().cities.filter((city) => city.faction === faction);
  const homeOn = (hex: Hex | null | undefined) => homes().find((one) => hex && sameHex(one.hex, hex));
  const home = (): City | null => homeOn(place) ?? homes()[0] ?? null;
  const nextCity = () => {
    const all = homes();
    const at = all.findIndex(({ hex }) => hex === home()?.hex);
    place = all[(at + 1) % all.length]?.hex ?? null;
    draw();
  };
  const city = cityScreen(story, picture, onCommand, close, nextCity);
  const hero = heroScreen(story, picture, onCommand, close);
  const find = findScreen(story, onCommand, close);

  const draw = () => {
    const world = now.world();
    city.show(world, faction, page === "city" ? home() : null, homes().length > 1);
    hero.show(world, page === "hero" ? now.hero() : null);
    find.show(world, page === "find" ? now.hero() : null);
  };
  return {
    elements: [city.element, hero.element, find.element],
    open(next) {
      page = next;
    },
    openCity(...wishes) {
      place = wishes.find((hex) => homeOn(hex)) ?? place;
      page = "city";
    },
    draw,
    home,
  };
}
