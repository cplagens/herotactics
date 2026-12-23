// What the AI answers, offers and ends (GAME_DESIGN §4.6). Decided by the attitude alone, which people can read.
import { ritualLeft } from "../../core/modules/ritual.ts";
import type { Rules } from "../../core/rules.ts";
import {
  type Attitude,
  attitudeOf,
  isBeaten,
  PEACE_FROM,
  TRUCE_FROM,
  WAR_BELOW,
} from "../../core/world/attitude.ts";
import type { WorldCommand } from "../../core/world/commands.ts";
import { isBreakable, offerRefusal, treatyOf } from "../../core/world/diplomacy.ts";
import type { WorldState } from "../../core/world/state.ts";

/** A refused offer is not made again every day. */
const PATIENCE = 4;

const fears = ({ reasons }: Attitude): boolean => reasons.some(({ reason }) => reason === "stronger");

export function negotiate(
  rules: Rules,
  world: WorldState,
): { readonly command: WorldCommand; readonly reason: string } | null {
  const { turn } = world;
  const [offer] = world.offers.filter(({ to }) => to === turn);
  if (offer) {
    if (offer.kind === "surrender")
      return { command: { type: "answerOffer", from: offer.from, accept: true }, reason: "they give up" };
    const { value } = attitudeOf(rules, world, turn, offer.from);
    const accept = value >= (offer.kind === "peace" ? PEACE_FROM : TRUCE_FROM);
    return { command: { type: "answerOffer", from: offer.from, accept }, reason: `attitude ${value}` };
  }
  for (const other of world.factions) {
    if (other === turn) continue;
    const givesUp = world.day % PATIENCE === 0 && isBeaten(rules, world, turn, other);
    if (givesUp && !offerRefusal(world, other, "surrender")) {
      return { command: { type: "offerTreaty", to: other, kind: "surrender" }, reason: "beaten" };
    }
    const attitude = attitudeOf(rules, world, turn, other);
    const treaty = treatyOf(world, turn, other);
    // A truce ends by itself, but a ritual does not wait for that
    const urgent = treaty?.kind === "peace" || ritualLeft(rules, world, other) !== null;
    if (urgent && isBreakable(world, other) && attitude.value <= WAR_BELOW) {
      return { command: { type: "breakTreaty", with: other }, reason: `attitude ${attitude.value}` };
    }
    // Whoever is not afraid would rather fight
    const wants = fears(attitude) && attitude.value >= TRUCE_FROM && world.day % PATIENCE === 0;
    if (wants && !offerRefusal(world, other, "truce")) {
      return {
        command: { type: "offerTreaty", to: other, kind: "truce" },
        reason: `attitude ${attitude.value}`,
      };
    }
  }
  return null;
}
