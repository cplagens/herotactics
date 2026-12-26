// What happens in a beat, and when and where: for the sounds (cues.ts) and for what flies through the air (view3d/).
// Like beats.ts it works out no rules.
import { type BattleState, findSquad, type SquadId } from "../core/battle/state.ts";
import type { BattleEvent } from "../core/commands.ts";
import { distance, type Hex, hexKey } from "../core/hex.ts";
import { kindOf } from "../core/rules.ts";
import type { EffectCue } from "../story/effect.ts";
import { goalHexes, spread } from "./after.ts";
import { along, type Beat, FALLS_FROM, IMPACT, isBlast } from "./beats.ts";
import { type Spot, spotOf } from "./hexLayout.ts";

export type Moment = {
  readonly cue: EffectCue;
  /** Whose it is, if the story knows a special one. */
  readonly unit: string | null;
  /** From 0 to 1, as the time of the beat. */
  readonly at: number;
  readonly spots: readonly Spot[];
  /** The other end of a blow or a shot: where it comes from, or for "shoot" where it goes. */
  readonly other: Spot | null;
};

/** A blow is heard coming. */
const SWING = 0.18;
/** After the blow, whoever is routed hits the ground. */
const GROUND = 0.6;
/** One barrel sets off the next: heard one after the other, although all is seen at once. */
export const CHAIN = 0.12;

const isOn = (hexes: readonly Hex[], hex: Hex) => hexes.some((one) => hexKey(one) === hexKey(hex));

type Add = (cue: EffectCue, at: number, by: SquadId | null, where: Hex | Spot | null, other?: Hex) => void;

export function momentsOf({ events, before, after }: Beat): Moment[] {
  const moments: Moment[] = [];
  const spotAt = (hex: Hex) => spotOf(hex, before.board[hexKey(hex)]?.height ?? 0);
  const unitOf = (id: SquadId | null) => {
    const unit = id === null ? null : findSquad(before, id)?.unit;
    return unit ? kindOf(unit) : null;
  };
  const add: Add = (cue, at, by, where, other) => {
    const unit = unitOf(by);
    const spots = where ? ["q" in where ? spotAt(where) : where] : [];
    moments.push({ cue, at, unit, spots, other: other ? spotAt(other) : null });
  };
  const [lead] = events;
  // Everybody hit by a blast: the blast is what is heard
  const blast = isBlast(lead);
  // Into a chasm: nobody hears it land
  const gone = new Set(
    events.flatMap((event) => (event.type === "squadFell" && event.deep ? event.squad : [])),
  );
  for (const event of events) {
    if (blast && event.type === "squadHit") continue;
    if (lead?.type === "orderGiven" && event.type === "squadHit") {
      add("strike", IMPACT, null, findSquad(before, event.target)?.hex ?? null);
      continue;
    }
    if (event.type === "squadRouted" && gone.has(event.squad)) continue;
    if (event.type === "barrierRaised") {
      const spots = event.hexes.map(spotAt);
      const unit = unitOf(event.squad);
      moments.push({ cue: "barrier", at: IMPACT / 2, unit, spots, other: null });
    } else if (event.type === "squadMoved") {
      const steps = event.path.length - 1;
      const path = event.path.map(spotAt);
      // The foot comes down in the middle of the way to the next hex, and again on it
      for (let step = 0; step < steps * 2; step++) {
        const at = (step + 0.5) / (steps * 2);
        add("step", at, event.squad, along(path, at));
      }
    } else tell(before, after, event, add);
  }
  return moments;
}

function tell(before: BattleState, after: BattleState, event: BattleEvent, add: Add): void {
  const hexOf = (id: SquadId, battle = before) => findSquad(battle, id)?.hex ?? null;
  const shoot = (by: SquadId, goal: Hex | null) => {
    const from = hexOf(by);
    add("shoot", 0, by, from, goal ?? undefined);
    if (from) add("fly", 0, by, goal, from);
  };
  switch (event.type) {
    case "squadHit": {
      const { squad, target, damage } = event;
      const [from, to] = [hexOf(squad), hexOf(target)];
      const far = from && to && distance(from, to) > 1;
      if (far) shoot(squad, to);
      else add("swing", SWING, squad, from);
      if (damage === 0) add("block", IMPACT, target, to, from ?? undefined);
      else add(far ? "impact" : "strike", IMPACT, squad, to, from ?? undefined);
      return;
    }
    case "areaStruck":
      shoot(event.squad, event.target);
      add("burst", IMPACT, event.squad, event.target);
      return;
    case "obstacleBurst":
      if (event.shot) shoot(event.squad, event.hex);
      add("burst", IMPACT, null, event.hex);
      return;
    case "engineFired": {
      const goal = event.hexes.at(-1) ?? event.hex;
      add("kick", 0, event.squad, event.hex);
      add("shoot", 0, null, event.hex, goal);
      add("fly", 0, null, goal, event.hex);
      // Where somebody is hit, not along the whole way
      for (const { hex } of before.squads.filter(({ hex, health }) => health > 0 && isOn(event.hexes, hex)))
        add("impact", IMPACT, null, hex, event.hex);
      return;
    }
    case "leverPulled":
      add("kick", 0, event.squad, event.hex);
      add("block", IMPACT, null, event.hex);
      return;
    case "waveCame":
    case "reservesCame":
      for (const { id, hex } of event.squads.slice(0, 3)) add("cast", IMPACT, id, hex);
      return;
    case "boonTaken":
      add("heal", 0, event.squad, hexOf(event.squad));
      for (const { id, hex } of event.changed) add("cast", IMPACT, id, hex);
      return;
    case "orderGiven":
      add("cast", 0, event.squad, hexOf(event.squad));
      for (const id of event.ready) add("shield", IMPACT / 2, id, hexOf(id));
      return;
    case "lootTaken":
      add("kick", 0, event.squad, event.hex);
      add("heal", IMPACT / 2, null, event.hex);
      return;
    case "captiveFreed":
      add("kick", 0, event.squad, event.hex);
      add("break", IMPACT / 2, null, event.hex);
      add("cast", IMPACT, event.freed.id, event.hex);
      return;
    case "groundBroke":
      add("burst", IMPACT, event.squad, hexOf(event.squad));
      for (const hex of event.hexes) add("break", IMPACT + CHAIN, null, hex);
      return;
    case "obstacleBroken":
      add("break", IMPACT + CHAIN, null, event.hex);
      return;
    case "obstacleRolled":
      add("kick", 0, event.squad, event.path[0] ?? null);
      add("roll", 0.08, null, event.path[0] ?? null);
      if (event.lost) add("drop", FALLS_FROM, null, event.path.at(-1) ?? null);
      return;
    case "squadShoved":
      add("push", 0.05, event.squad, event.path[0] ?? null, hexOf(event.squad) ?? undefined);
      return;
    case "squadPassed":
      add("cast", 0, null, event.from);
      add("shield", IMPACT, null, event.to);
      return;
    case "squadFell":
      if (event.deep) add("drop", 0, event.squad, hexOf(event.squad));
      else add("strike", IMPACT, null, hexOf(event.squad));
      return;
    case "squadCarried":
      add("step", 0, null, event.path[0] ?? null);
      add("roll", 0.1, null, event.path[0] ?? null);
      return;
    case "squadCrashed":
      if (event.by) add("push", 0.05, event.by, hexOf(event.squad), hexOf(event.by) ?? undefined);
      add("block", IMPACT, null, event.hex);
      add("strike", IMPACT, null, hexOf(event.squad));
      return;
    case "squadHarmed":
    case "trapSprung":
      add("strike", IMPACT, null, hexOf(event.squad));
      return;
    case "squadRouted":
      add("rout", GROUND, event.squad, hexOf(event.squad, after));
      return;
    case "spellCast":
    case "terrainChanged":
    case "trapSet":
      add("cast", 0, event.squad, hexOf(event.squad));
      return;
    case "squadHealed":
      add("heal", IMPACT / 2, event.squad, hexOf(event.target));
      return;
    case "groundGave":
      add("break", IMPACT, null, event.hex);
      return;
    case "ringClosed":
      // Three places are enough to hear and to see it
      for (const part of [0, 1, 2])
        add("break", IMPACT, null, event.hexes[Math.floor((event.hexes.length * part) / 3)] ?? null);
      return;
    case "groundTurned":
    case "groundGrew":
      for (const hex of spread(
        event.changed.map((one) => one.hex),
        3,
      ))
        add("block", IMPACT, null, hex);
      return;
    case "mistMoved":
    case "windBlew":
      for (const { hex } of before.squads.filter(({ health }) => health > 0).slice(0, 4))
        add("roll", 0, null, hex);
      return;
    case "stonesFell":
      // One after the other, as they would come
      for (const [index, hex] of spread(event.hexes, 4).entries())
        add("burst", IMPACT + index * CHAIN, null, hex);
      return;
    case "pointWon":
      add("shield", IMPACT / 2, null, goalHexes(after)[0] ?? null);
      return;
    case "squadShielded":
      add("shield", IMPACT / 2, event.squad, hexOf(event.target));
      return;
    case "squadPoisoned":
      add("poison", IMPACT / 2, event.squad, hexOf(event.target));
      return;
    case "poisonHurt":
      add("poison", IMPACT / 2, null, hexOf(event.squad));
      return;
    case "sideRetreated":
      add("retreat", 0, null, null);
      return;
    // Told above, or nothing of it is seen either
    case "squadMoved":
    case "barrierRaised":
    case "roundStarted":
    case "turnStarted":
    case "barriersFell":
    case "fireSpread":
    case "firesOut":
    case "squadWaited":
    case "squadDefended":
    case "battleEnded":
      return;
  }
}
