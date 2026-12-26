// What stands above the head of a squad: health, signs, and what the chosen command would do to it.
import { isCaptain } from "../core/battle/captain.ts";
import type { Squad } from "../core/battle/state.ts";
import type { Theme } from "../story/types.ts";
import type { BattlePicture } from "../view/BattleScene.ts";
import type { UnitLooks } from "../view/tokens.ts";
import type { TagText } from "./labels.ts";

type Change = NonNullable<BattlePicture["preview"]>["health"][number];

export function tagText(
  { theme, units }: { readonly theme: Theme; readonly units: UnitLooks },
  { battle, healed }: Pick<BattlePicture, "battle" | "healed">,
  squad: Squad,
  change: Change | null,
): TagText {
  const most = units.get(squad.unit)?.health ?? squad.health;
  const signs = [
    isCaptain(battle, squad) ? "♛" : "",
    squad.shield > 0 ? `⛨${squad.shield}` : "",
    squad.poison ? "☠" : "",
    squad.defending ? "⛊" : "",
    healed.some(({ q, r }) => q === squad.hex.q && r === squad.hex.r) ? "✚" : "",
  ];
  return {
    side: squad.side,
    colour: theme.factions[battle.sides[squad.side]]?.colour ?? theme.colours.muted,
    health: squad.health,
    full: squad.health / most,
    after: change && [change.after[0] / most, change.after[1] / most],
    signs: signs.filter(Boolean).join(" "),
    forecast: change && changeText(change.before, change.after),
    active: squad.id === battle.active && !battle.winner,
  };
}

/** "−7–9 ✕?": loses 7 to 9 health and may be routed. */
export function changeText(before: number, [least, most]: readonly [number, number]): string {
  if (least > before) return `+${least - before}`;
  const loss = least === most ? `${before - least}` : `${before - most}–${before - least}`;
  return `−${loss}${least > 0 ? "" : most > 0 ? " ✕?" : " ✕"}`;
}
