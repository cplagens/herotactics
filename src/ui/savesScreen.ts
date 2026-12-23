// The saved games of a story, sorted by game: go on, go back to an earlier day, take along as a file.
import type { SaveError } from "../core/save.ts";
import { language, storyText, t } from "../i18n/i18n.ts";
import type { StoryPack } from "../story/types.ts";
import { button } from "./button.ts";
import { el } from "./el.ts";
import { saveHash, storyHash } from "./route.ts";

/** What the list says about a save. The same as `SaveInfo` in platform/saveList.ts, which ui does not know. */
export type SaveEntry = {
  readonly id: string;
  readonly game: string;
  readonly kind: "running" | "day" | "battle" | "manual";
  readonly world: string;
  readonly faction: string;
  readonly day: number;
  readonly time: number;
};

export type SavesHandlers = {
  readonly onExport: (save: SaveEntry) => void;
  readonly onDelete: (save: SaveEntry) => void;
  readonly onImport: (file: File) => void;
};

export type SavesNotice = SaveError | "gone" | "imported" | "forbidden" | null;

export const noticeText = (notice: Exclude<SavesNotice, null>): string => {
  if (notice === "imported") return t("saves.imported");
  return notice === "forbidden" ? t("saves.forbidden") : t(`saveError.${notice}`);
};

/** The newest first, as the entries come; within a game the one to go on with, then those kept by hand. */
export function gamesOf(entries: readonly SaveEntry[]): SaveEntry[][] {
  const games = new Map<string, SaveEntry[]>();
  for (const entry of entries) games.set(entry.game, [...(games.get(entry.game) ?? []), entry]);
  const rank = ({ kind }: SaveEntry) => (kind === "running" ? 0 : kind === "manual" ? 1 : 2);
  return [...games.values()].map((game) => game.sort((a, b) => rank(a) - rank(b)));
}

export function savesScreen(
  story: StoryPack,
  entries: readonly SaveEntry[],
  notice: SavesNotice,
  /** The browser clears the storage after a while: say what helps. */
  forgetful: boolean,
  handlers: SavesHandlers,
): HTMLElement {
  const file = el("input", {
    class: "visually-hidden",
    attrs: { type: "file", accept: ".json,application/json", id: "import" },
    on: {
      change: () => {
        const [chosen] = file.files ?? [];
        if (chosen) handlers.onImport(chosen);
      },
    },
  });
  return el(
    "div",
    { class: "setup-screen" },
    el(
      "header",
      { class: "setup-header" },
      el("a", { class: "button", attrs: { href: storyHash(story.id) } }, t("battle.back")),
      el("h1", {}, t("saves.title")),
      file,
      el("label", { class: "button", attrs: { for: "import" } }, t("saves.import")),
    ),
    el("p", { attrs: { role: "status" } }, notice ? el("strong", {}, noticeText(notice)) : ""),
    el("p", { class: "muted" }, t(entries.length > 0 ? "saves.note" : "saves.none")),
    ...(forgetful ? [el("p", { class: "muted" }, t("saves.homeScreen"))] : []),
    ...gamesOf(entries).map((game) => gameList(story, game, handlers)),
  );
}

function gameList(story: StoryPack, game: readonly SaveEntry[], handlers: SavesHandlers): HTMLElement {
  const [first] = game;
  const title = first
    ? t("saves.game", {
        world: storyText(story.texts, `world.${first.world}`),
        faction: storyText(story.texts, `faction.${first.faction}`),
      })
    : "";
  return el(
    "section",
    { class: "saves" },
    el("h2", {}, title),
    el("ul", { class: "city-cards" }, ...game.map((save) => saveCard(story, save, handlers))),
  );
}

function saveCard(story: StoryPack, save: SaveEntry, { onExport, onDelete }: SavesHandlers): HTMLElement {
  const name = t(`saves.kind.${save.kind}`, { day: save.day });
  const time = new Date(save.time).toLocaleString(language(), { dateStyle: "medium", timeStyle: "short" });
  let sure = false;
  const remove = button(
    t("saves.delete"),
    () => {
      if (sure) return onDelete(save);
      sure = true;
      remove.textContent = t("saves.deleteSure");
      describe();
    },
    "quiet",
  );
  const describe = () => remove.setAttribute("aria-label", `${remove.textContent} ${name}, ${time}`);
  describe();
  const take = button(t("saves.export"), () => onExport(save), "quiet");
  take.setAttribute("aria-label", `${t("saves.export")}: ${name}, ${time}`);
  const load = el(
    "a",
    {
      class: save.kind === "running" ? "button primary" : "button",
      attrs: { href: saveHash(story.id, save.id), "aria-label": `${t("saves.load")}: ${name}, ${time}` },
    },
    t("saves.load"),
  );
  return el(
    "li",
    { class: "city-card" },
    el("div", { class: "city-text" }, el("strong", {}, name), el("span", { class: "muted" }, time)),
    el("div", { class: "save-buttons" }, take, remove, load),
  );
}
