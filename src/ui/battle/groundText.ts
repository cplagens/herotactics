// What a hex of the battlefield is like, in words: its ground, and what lies on it or is about to happen there.
import { HIGH_GROUND, HIGH_RANGE } from "../../core/battle/attack.ts";
import { ringAt } from "../../core/battle/closing.ts";
import { circlesOf } from "../../core/battle/goal.ts";
import { turnsIn } from "../../core/battle/rhythm.ts";
import { growsHere } from "../../core/battle/spreading.ts";
import type { BattleState, Side } from "../../core/battle/state.ts";
import { strikesAt } from "../../core/battle/strikes.ts";
import { gustAt, gustHarm, isSheltered } from "../../core/battle/wind.ts";
import { type Hex, hexKey, neighbours } from "../../core/hex.ts";
import { terrainDef } from "../../core/rules.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { describeField } from "../fieldPanel.ts";

export type Ground = {
  readonly name: string;
  /** A few words each, for everybody who stands or walks here. */
  readonly facts: readonly string[];
  /** Whole sentences: what sets this hex apart, most of them have none. */
  readonly notes: readonly string[];
};

/** Rounds ahead in which the edge is said to come: more would only be a number. */
const SOON = 3;

/** `going`: what would happen to the squad on its way there is told already, so only the rest. Null: no such hex. */
export function groundAt(story: StoryPack, battle: BattleState, hex: Hex, going = false): Ground | null {
  const key = hexKey(hex);
  const field = battle.board[key];
  if (!field) return null;
  const { name, facts } = describeField(story, field);
  const def = terrainDef(story, field.terrain);
  const { chasm, cover, harm, slippery, mends, gives, leads, flows, spreads, burns, moveCost } = def;
  const growth = growsHere(story, battle, hex);
  const nameOf = (side: Side) => storyText(story.texts, `faction.${battle.sides[side]}`);
  const barrier = battle.barriers[key];
  const fire = battle.fires[key];
  const trap = battle.traps[key];
  const landing = [
    ...(fire ? [t("field.fire", { harm: fire.harm, round: fire.until })] : []),
    ...(harm ? [t("field.harm", { harm })] : []),
    ...(mends ? [t("field.mends", { amount: mends.amount })] : []),
    ...(gives ? [t(terrainDef(story, gives).chasm ? "field.drops" : "field.gives")] : []),
    ...(flows ? [t("field.flows", { hexes: flows.distance })] : []),
  ];
  const others = [
    ...(barrier ? [t("field.barrier", { side: nameOf(barrier.side), round: barrier.until })] : []),
    ...(trap ? [t("field.trap", { side: nameOf(trap.side), harm: trap.harm })] : []),
    ...(chasm ? [t("field.chasm")] : []),
    ...(battle.goal?.hexes.includes(key)
      ? [
          t(circlesOf(battle).length > 1 ? "field.circles" : "field.circle", {
            needed: battle.goal.needed,
          }),
        ]
      : []),
    ...(leads ? [t("field.leads")] : []),
    ...(slippery ? [t("field.slippery")] : []),
    ...(field.height > 0 ? [t("field.high", { percent: HIGH_GROUND, hexes: HIGH_RANGE })] : []),
    ...(moveCost !== null && besideChasm(story, battle, hex) ? [t("field.edge")] : []),
    ...(isStruck(battle, hex) && battle.strikes ? [t("field.strike", { harm: battle.strikes.harm })] : []),
    ...turningNote(story, battle, field.terrain),
    ...(growth
      ? [t("field.growth", { round: growth.round, terrain: storyText(story.texts, `terrain.${growth.to}`) })]
      : []),
    ...(spreads
      ? [
          t("field.spreads", {
            rounds: spreads.every,
            terrain: storyText(story.texts, `terrain.${spreads.onto}`),
          }),
        ]
      : []),
    ...(burns ? [t("field.burns")] : []),
    ...(moveCost === null ? [] : windNote(story, battle, hex)),
    ...closingNote(story, battle, hex),
  ];
  return {
    name,
    facts: [...facts, ...(cover ? [t("field.cover", { percent: cover })] : [])],
    notes: going ? others : [...others, ...landing],
  };
}

/** Whether a stone comes down here at the end of this round. */
export const isStruck = (battle: BattleState, hex: Hex): boolean =>
  strikesAt(battle, battle.round).some((one) => hexKey(one) === hexKey(hex));

const besideChasm = (story: StoryPack, { board }: BattleState, hex: Hex): boolean =>
  neighbours(hex).some((next) => {
    const field = board[hexKey(next)];
    return field !== undefined && terrainDef(story, field.terrain).chasm === true;
  });

/** What this ground will be next, and when. */
function turningNote(story: StoryPack, battle: BattleState, terrain: string): string[] {
  const rounds = turnsIn(battle);
  if (!battle.rhythm || rounds === null) return [];
  const [one, other] = battle.rhythm.swap;
  if (terrain !== one && terrain !== other) return [];
  const next = storyText(story.texts, `terrain.${terrain === one ? other : one}`);
  return [t("field.turns", { round: battle.round + rounds, terrain: next })];
}

/** Only while a gust is coming: which hexes are safe changes with each. */
function windNote(story: StoryPack, battle: BattleState, hex: Hex): string[] {
  const to = gustAt(battle, battle.round);
  if (to === null || battle.obstacles[hexKey(hex)]) return [];
  if (isSheltered(battle, hex, to)) return [t("field.sheltered")];
  return gustHarm(story, battle, hex, to) > 0 ? [t("field.gust")] : [];
}

function closingNote(story: StoryPack, battle: BattleState, hex: Hex): string[] {
  if (!battle.closing) return [];
  const terrain = storyText(story.texts, `terrain.${battle.closing.to}`);
  for (let round = battle.round + 1; round <= battle.round + SOON; round++) {
    const closes = ringAt(story, battle, round).some((one) => hexKey(one) === hexKey(hex));
    if (closes) return [t("field.closes", { round, terrain })];
  }
  return [];
}
