// What the calendar of a story says about the ground (rule module "terrainCycle"): always in sight, and in detail for
// a single hex.
import { type Hex, hexKey } from "../../core/hex.ts";
import type { Field } from "../../core/map.ts";
import { changedField, cycleOf, type Phase, phaseOn } from "../../core/modules/terrainCycle.ts";
import { cityOn, type Hero, originalFields, type WorldState } from "../../core/world/state.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack, TerrainCycleDef } from "../../story/types.ts";

/** From here on the calendar warns by itself. */
const SOON = 3;

const cycleName = ({ texts }: StoryPack) => storyText(texts, "module.terrainCycle");

/** Null: the story has no such calendar. */
export function calendarText(story: StoryPack, world: WorldState): { text: string; urgent: boolean } | null {
  const def = cycleOf(story);
  if (!def) return null;
  const { on, days } = phaseOn(def, world.day);
  const text = t(on ? "world.cycleOn" : "world.cycleIn", { name: cycleName(story), days });
  return { text, urgent: on || days <= SOON };
}

/** Whether a change is near enough to show it without being asked. While it lasts, everyone sees it anyway. */
export function isSoon(story: StoryPack, { day }: WorldState): boolean {
  const def = cycleOf(story);
  const phase = def && phaseOn(def, day);
  return Boolean(phase && !phase.on && phase.days <= SOON);
}

type Change = {
  readonly def: TerrainCycleDef;
  readonly phase: Phase;
  readonly dry: Field;
  readonly changed: Field;
};
/** Null for a hex the calendar does not touch. */
function changeAt(story: StoryPack, world: WorldState, hex: Hex): Change | null {
  const def = cycleOf(story);
  const dry = originalFields(story, world).get(hexKey(hex));
  if (!def || !dry) return null;
  const phase = phaseOn(def, world.day);
  const changed = changedField(def, dry, phase.level);
  return changed === dry ? null : { def, phase, dry, changed };
}

/** For the panel about a hex, empty if nothing happens there. */
export function hexCalendar(story: StoryPack, world: WorldState, hex: Hex): string[] {
  const change = changeAt(story, world, hex);
  if (!change) return [];
  const { phase, dry, changed } = change;
  const terrain = storyText(story.texts, `terrain.${(phase.on ? dry : changed).terrain}`);
  const values = { name: cycleName(story), days: phase.days, terrain };
  return [t(phase.on ? "world.cycleHexOn" : "world.cycleHexIn", values)];
}

/** What a hero should know before the day ends. */
export function heroWarning(story: StoryPack, world: WorldState, { hex, faction }: Hero): string | null {
  const change = changeAt(story, world, hex);
  if (!change || change.def.harm === 0 || cityOn(world, hex)?.faction === faction) return null;
  const { def, phase, changed } = change;
  // The last day of it hurts no more, only the mornings do
  if (phase.on ? phase.days === 1 : phase.days > 1) return null;
  const terrain = storyText(story.texts, `terrain.${changed.terrain}`);
  const values = { name: cycleName(story), terrain, harm: def.harm };
  return t(phase.on ? "world.cycleNow" : "world.cycleTomorrow", values);
}
