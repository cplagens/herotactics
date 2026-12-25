// What can be heard in a beat, and when. Like beats.ts it works out no rules and knows no device: the sounds themselves
// belong to the story, playing them to platform/sound.ts.
import { type BattleState, findSquad } from "../core/battle/state.ts";
import type { BattleEvent } from "../core/commands.ts";
import { distance } from "../core/hex.ts";
import type { SoundCue } from "../story/sound.ts";
import { type Beat, FALLS_FROM, IMPACT } from "./beats.ts";

export type Cue = {
  readonly cue: SoundCue;
  /** Whose sound it is, if the story knows a special one. */
  readonly unit: string | null;
  /** From 0 to 1, as the time of the beat. */
  readonly at: number;
};

/** A blow is heard coming. */
const SWING = 0.18;
/** After the blow, whoever is routed hits the ground. */
const GROUND = 0.6;
/** One barrel sets off the next: heard one after the other, although all is seen at once. */
const CHAIN = 0.12;
/** More of the same at once is only noise. */
const MOST = 3;

export function cuesOf({ events, before }: Beat): Cue[] {
  const cues: Cue[] = [];
  const add = (cue: SoundCue, at: number, unit: string | null = null) => {
    const same = cues.filter((other) => other.cue === cue);
    if (cue !== "step" && same.length >= MOST) return;
    // Exactly together two sounds are only a louder one
    const last = same.at(-1);
    const free = cue !== "step" && last && at <= last.at ? last.at + CHAIN : at;
    cues.push({ cue, at: Math.min(1, free), unit });
  };
  const [lead] = events;
  // Everybody hit by a blast: the blast is what is heard
  const blast = lead?.type === "areaStruck" || lead?.type === "obstacleBurst";
  // Into a chasm: nobody hears it land
  const gone = new Set(
    events.flatMap((event) => (event.type === "squadFell" && event.deep ? event.squad : [])),
  );
  for (const event of events) {
    if (blast && event.type === "squadHit") continue;
    if (event.type === "squadRouted" && gone.has(event.squad)) continue;
    hear(before, event, add);
  }
  return cues.sort((a, b) => a.at - b.at);
}

function hear(
  before: BattleState,
  event: BattleEvent,
  add: (cue: SoundCue, at: number, unit?: string | null) => void,
): void {
  const unitOf = (id: string) => findSquad(before, id)?.unit ?? null;
  switch (event.type) {
    case "squadMoved": {
      const steps = event.path.length - 1;
      // The foot comes down in the middle of the way to the next hex, and again on it
      for (let step = 0; step < steps * 2; step++)
        add("step", (step + 0.5) / (steps * 2), unitOf(event.squad));
      return;
    }
    case "squadHit": {
      const [from, to] = [findSquad(before, event.squad), findSquad(before, event.target)];
      const far = from && to && distance(from.hex, to.hex) > 1;
      add(far ? "shoot" : "swing", far ? 0 : SWING, unitOf(event.squad));
      if (event.damage === 0) add("block", IMPACT, unitOf(event.target));
      else add(far ? "impact" : "strike", IMPACT, unitOf(event.squad));
      return;
    }
    case "areaStruck":
      add("shoot", 0, unitOf(event.squad));
      add("burst", IMPACT, unitOf(event.squad));
      return;
    case "obstacleBurst":
      if (event.shot) add("shoot", 0, unitOf(event.squad));
      add("burst", IMPACT);
      return;
    case "obstacleBroken":
      add("break", IMPACT + CHAIN);
      return;
    case "obstacleRolled":
      add("kick", 0, unitOf(event.squad));
      add("roll", 0.08);
      if (event.lost) add("drop", FALLS_FROM);
      return;
    case "squadShoved":
      add("push", 0.05, unitOf(event.squad));
      return;
    case "squadFell":
      if (event.deep) add("drop", 0, unitOf(event.squad));
      else add("strike", IMPACT);
      return;
    case "squadRouted":
      add("rout", GROUND, unitOf(event.squad));
      return;
    case "spellCast":
    case "terrainChanged":
      add("cast", 0, unitOf(event.squad));
      return;
    case "barrierRaised":
      add("barrier", IMPACT / 2, unitOf(event.squad));
      return;
    case "squadHealed":
      add("heal", IMPACT / 2, unitOf(event.squad));
      return;
    case "squadShielded":
      add("shield", IMPACT / 2, unitOf(event.squad));
      return;
    case "squadPoisoned":
      add("poison", IMPACT / 2, unitOf(event.squad));
      return;
    case "poisonHurt":
      add("poison", IMPACT / 2);
      return;
    case "sideRetreated":
      add("retreat", 0);
      return;
    // Nothing of these is seen either
    case "roundStarted":
    case "turnStarted":
    case "barriersFell":
    case "squadWaited":
    case "squadDefended":
    case "battleEnded":
      return;
  }
}
