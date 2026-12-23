// Spells of heroes (GAME_DESIGN §6): effects from the catalogue of abilities, paid with spell power.
import type { RuleError } from "../commands.ts";
import type { Hex } from "../hex.ts";
import { heroDef, type Rules, spellDef } from "../rules.ts";
import { applyEffect, type Effect, hexesInRange } from "./abilities.ts";
import { evenLuck, type Luck } from "./luck.ts";
import { type BattleState, changeSquad, type Squad } from "./state.ts";

/** The battle after the spell, or why it cannot be cast like this. */
export function castSpell(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
  id: string,
  target: Hex,
  luck: Luck,
): Effect | RuleError {
  // Checked first: the id may come from another device, and spellDef throws on an unknown one
  if (!heroDef(rules, squad.unit)?.spells.includes(id)) return "noSpell";
  const spell = spellDef(rules, id);
  const power = squad.power - spell.cost;
  if (power < 0) return "noPower";
  const effect = applyEffect(rules, changeSquad(battle, squad.id, { power }), squad, spell, target, luck);
  if (typeof effect === "string") return effect;
  // Built anew, so that nothing else a sender put into the command ends up in the event
  const hex = { q: target.q, r: target.r };
  return {
    battle: effect.battle,
    events: [{ type: "spellCast", squad: squad.id, spell: id, target: hex, power }, ...effect.events],
  };
}

/** Every way to cast a spell that has an effect, in a fixed order. */
export function spellTargets(
  rules: Rules,
  battle: BattleState,
  squad: Squad,
): { spell: string; target: Hex }[] {
  return (heroDef(rules, squad.unit)?.spells ?? []).flatMap((spell) =>
    hexesInRange(rules, battle, squad, spellDef(rules, spell))
      .filter((hex) => typeof castSpell(rules, battle, squad, spell, hex, evenLuck) !== "string")
      .map((target) => ({ spell, target })),
  );
}
