// What scouts report in the morning (GAME_DESIGN §7): an army that nobody sees yet, but that could soon stand before a
// city. Roughly how strong and from where, so that an attack never comes out of nowhere. The exact place stays hidden.
import { distance, headingOf, hexKey } from "../hex.ts";
import { heroDefOf, type Rules } from "../rules.ts";
import type { FactionId } from "../state.ts";
import type { WorldEvent } from "./commands.ts";
import { treatyOf } from "./diplomacy.ts";
import { armyOf, mightOf, oddsOf } from "./might.ts";
import { inSight } from "./sight.ts";
import type { WorldState } from "./state.ts";

/** Whoever is further away than so many days is not worth waking anyone for. */
const DAYS = 2;
/** Percent of the might of the strongest hero of one's own. */
const STRONGER = 130;
const WEAKER = 75;

export type Strength = "weaker" | "equal" | "stronger";

export function scoutReports(rules: Rules, world: WorldState, faction: FactionId): WorldEvent[] {
  const seen = inSight(rules, world, faction);
  const cities = world.cities.filter((city) => city.faction === faction);
  const might = Math.max(
    0,
    ...world.heroes.filter((hero) => hero.faction === faction).map((hero) => mightOf(rules, armyOf(hero))),
  );
  return world.heroes.flatMap((hero): WorldEvent[] => {
    const { hex, unit } = hero;
    if (hero.faction === faction || seen.has(hexKey(hex)) || treatyOf(world, faction, hero.faction))
      return [];
    const [near] = cities
      .map((city) => ({ city: city.hex, far: distance(city.hex, hex) }))
      .sort((a, b) => a.far - b.far);
    if (!near) return [];
    // As the crow flies: the way itself would give away too much
    const days = Math.ceil(near.far / heroDefOf(rules, unit).march);
    if (days > DAYS) return [];
    const odds = oddsOf(mightOf(rules, armyOf(hero)), might);
    const strength: Strength = odds >= STRONGER ? "stronger" : odds <= WEAKER ? "weaker" : "equal";
    const heading = headingOf(near.city, hex);
    return [{ type: "armyReported", faction, rival: hero.faction, city: near.city, heading, days, strength }];
  });
}
