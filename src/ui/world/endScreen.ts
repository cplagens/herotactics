// The end of a game: who has won, why, and where to go from here.
import type { FactionId } from "../../core/state.ts";
import type { WorldState } from "../../core/world/state.ts";
import { EXILE } from "../../core/world/victory.ts";
import { storyText, t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { savesHash, storyHash, worldHash } from "../route.ts";
import { fillDialog } from "./dialog.ts";
import { factionName } from "./worldInfo.ts";

export type EndScreen = {
  readonly element: HTMLDialogElement;
  readonly show: (world: WorldState, viewer: FactionId, open: boolean) => void;
};

export type Ending = "won" | "lost" | null;

/** Null while the game goes on for this faction. */
export function endingFor({ winner, factions }: WorldState, viewer: FactionId): Ending {
  if (winner === viewer) return "won";
  return winner || !factions.includes(viewer) ? "lost" : null;
}

export function endTexts(
  story: Pick<StoryPack, "texts">,
  world: WorldState,
  viewer: FactionId,
): { readonly title: string; readonly texts: readonly string[] } {
  const { day, winner, exile } = world;
  // With rivals still in the game, only a ritual can have ended it
  const ritual = winner !== null && world.factions.length > 1;
  const name = ritual ? storyText(story.texts, "module.ritual") : "";
  if (winner === viewer) {
    const text = ritual ? t("end.wonRitual", { day, name }) : t("end.wonText", { day });
    return { title: t("end.won"), texts: [text] };
  }
  const homeless = (exile[viewer] ?? 0) > EXILE;
  return {
    title: t("end.lost"),
    texts: [
      ritual ? t("end.ritual", { name }) : homeless ? t("end.exile", { days: EXILE }) : t("end.nothing"),
      ...(winner ? [t("end.winner", { faction: factionName(story, winner), day })] : []),
      t("end.again"),
    ],
  };
}

export function endScreen(story: StoryPack, onClose: () => void): EndScreen {
  const element = el("dialog", { class: "city-screen end-screen", on: { close: onClose } });
  const link = (href: string, text: string, kind = "") =>
    el("a", { class: `button ${kind}`.trim(), attrs: { href } }, text);
  return {
    element,
    show(world, viewer, open) {
      const ending = open ? endingFor(world, viewer) : null;
      if (!ending) {
        if (element.open) element.close();
        return;
      }
      const { title, texts } = endTexts(story, world, viewer);
      const saves = link(savesHash(story.id), t("saves.title"), ending === "lost" ? "primary" : "");
      const again = link(worldHash(story.id, world.id), t("end.newGame"), ending === "won" ? "primary" : "");
      fillDialog(
        element,
        el("h1", {}, title),
        ...texts.map((text) => el("p", {}, text)),
        el(
          "div",
          { class: "end-actions" },
          ...(ending === "lost" ? [saves, again] : [again, saves]),
          button(t("end.map"), () => element.close()),
          link(storyHash(story.id), t("world.leave")),
        ),
      );
    },
  };
}
