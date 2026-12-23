// Events of the world map as lines of the log. Null: seen on the map, not worth a line.
import type { WorldEvent } from "../../core/world/commands.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";

export function worldEventText({ texts }: Pick<StoryPack, "texts">, event: WorldEvent): string | null {
  switch (event.type) {
    case "heroMoved":
      return null;
    case "outpostTaken":
      return t("worldEvent.outpostTaken", { outpost: storyText(texts, `outpost.${event.outpost}`) });
    case "dayStarted":
      return t("world.day", { day: event.day });
  }
}
