// What the units of a story look like, for the board and for the menus. Belongs to the entry point, like battle.ts.
import { strikePower, strikeRange } from "./core/battle/reach.ts";
import type { Side } from "./core/battle/state.ts";
import type { FactionId } from "./core/state.ts";
import type { StoryPack } from "./story/types.ts";
import type { Portraits } from "./ui/battle/orderBar.ts";
import { buildOf } from "./view/figures/size.ts";
import { portraitOf } from "./view/game.ts";
import type { UnitLooks } from "./view/tokens.ts";

export function unitLooks(story: StoryPack, letters: ReadonlyMap<string, string>): UnitLooks {
  const figures = story.look.figures ?? {};
  const units = [
    ...story.units.map((unit) => ({ ...unit, key: `unit.${unit.id}` })),
    ...story.heroes.map((hero) => ({ ...hero, key: `hero.${hero.id}` })),
  ].map((unit) => ({ ...unit, attack: strikePower(story, unit.id) }));
  return new Map(
    units.map((unit) => {
      const { id, key, health, attack, armour } = unit;
      const [figure, build] = [figures[key] ?? null, buildOf(unit, units)];
      const range = strikeRange(story, id);
      return [id, { letters: letters.get(id) ?? "?", figure, build, health, attack, armour, range }];
    }),
  );
}

/** Draws each picture once. The order shows a squad several times, so everyone gets a copy. */
export function unitPictures(story: StoryPack, looks: UnitLooks) {
  const { factions, colours } = story.look.theme;
  const drawn = new Map<string, HTMLCanvasElement>();
  return (unit: string, faction: FactionId, round = true): HTMLCanvasElement | null => {
    const look = looks.get(unit);
    if (!look?.figure) return null;
    const key = `${faction} ${round} ${unit}`;
    const { figure, build } = look;
    const inks = { faction: factions[faction]?.colour ?? colours.muted, ink: colours.text };
    const picture = drawn.get(key) ?? portraitOf({ figure, build, round, inks }, 88);
    drawn.set(key, picture);
    const copy = picture.cloneNode() as HTMLCanvasElement;
    copy.getContext("2d")?.drawImage(picture, 0, 0);
    return copy;
  };
}

export function portraits(
  story: StoryPack,
  sides: Readonly<Record<Side, FactionId>>,
  looks: UnitLooks,
): Portraits {
  const picture = unitPictures(story, looks);
  return (unit, side) => picture(unit, sides[side], side === "attacker");
}
