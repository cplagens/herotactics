// The AI on the world map. For now it only lets the days pass: rivals with goals come in phase 4 (ARCHITECTURE §6).

import type { PlayerView } from "../../core/visibility.ts";
import type { WorldCommand } from "../../core/world/commands.ts";

export function playWorld({ battle }: PlayerView): WorldCommand {
  return { type: battle ? "closeBattle" : "endDay" };
}
