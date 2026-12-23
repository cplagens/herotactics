// Before a battle on the world map: who meets whom, how it could end, and whether the player wants to play it.
import type { Side } from "../../core/battle/state.ts";
import type { FactionId } from "../../core/state.ts";
import type { PlayerView } from "../../core/visibility.ts";
import { t } from "../../i18n/i18n.ts";
import type { StoryPack } from "../../story/types.ts";
import { button } from "../button.ts";
import { el } from "../el.ts";
import { fillDialog } from "./dialog.ts";
import { armyList, factionName, type UnitPicture } from "./worldInfo.ts";

export type Trial = { readonly won: boolean; readonly left: number };
type Battle = NonNullable<PlayerView["battle"]>;

export type BattleIntro = {
  readonly element: HTMLDialogElement;
  /** Answers how the player wants to have it. */
  readonly ask: (battle: Battle, side: Side) => Promise<"fight" | "quick">;
  /** What the battles that were tried out say. Call again whenever there is another one. */
  readonly forecast: (trials: readonly Trial[], total: number) => void;
  /** Shows how a quick battle has ended, until the player has seen enough. */
  readonly result: (battle: Battle, side: Side) => Promise<void>;
  readonly close: () => void;
};

/** What the trials say, in one line. */
export function forecastText(trials: readonly Trial[], total: number): string {
  if (trials.length === 0) return t("intro.thinking");
  const won = trials.filter((trial) => trial.won);
  const left = Math.round(won.reduce((sum, trial) => sum + trial.left, 0) / Math.max(1, won.length));
  const chance = t("intro.chance", { won: won.length, of: trials.length });
  return [
    chance,
    ...(won.length > 0 ? [t("intro.left", { left })] : []),
    ...(trials.length < total ? [t("intro.more")] : []),
  ].join(" ");
}

export function battleIntro(story: StoryPack, picture: UnitPicture): BattleIntro {
  let answer = (_choice: "fight" | "quick") => {};
  // Whoever closes the page wants to see the battle, or has seen its result
  const element = el("dialog", { class: "city-screen end-screen", on: { close: () => answer("fight") } });
  const line = el("p", { attrs: { role: "status" } });

  const army = (battle: Battle, faction: FactionId, side: Side) =>
    el(
      "section",
      {},
      el("h2", {}, factionName(story, faction)),
      armyList(
        story,
        faction,
        battle.squads.filter((squad) => squad.side === side),
        picture,
      ),
    );
  const armies = (battle: Battle, side: Side) => {
    const other = side === "attacker" ? "defender" : "attacker";
    return el(
      "div",
      { class: "intro-armies" },
      army(battle, battle.sides[side], side),
      army(battle, battle.sides[other], other),
    );
  };

  return {
    element,
    forecast(trials, total) {
      line.textContent = `${t("intro.forecast")} ${forecastText(trials, total)}`;
    },
    ask(battle, side) {
      const enemy = factionName(story, battle.sides[side === "attacker" ? "defender" : "attacker"]);
      const title = side === "attacker" ? "worldEvent.battleStarted" : "worldEvent.attacked";
      return new Promise((resolve) => {
        const pick = (choice: "fight" | "quick") => {
          answer = () => {};
          resolve(choice);
          // While a quick battle is played, this page says so
          if (choice === "fight") element.close();
          else {
            line.textContent = t("intro.playing");
            actions.remove();
          }
        };
        const actions = el(
          "div",
          { class: "end-actions" },
          button(t("intro.fight"), () => pick("fight"), "primary"),
          button(t("intro.quick"), () => pick("quick")),
        );
        answer = pick;
        fillDialog(
          element,
          el("h1", {}, t(title, { faction: enemy })),
          line,
          actions,
          el("p", { class: "muted" }, t("intro.hint")),
          armies(battle, side),
        );
      });
    },
    result(battle, side) {
      return new Promise((resolve) => {
        answer = () => resolve();
        fillDialog(
          element,
          el("h1", {}, t(battle.winner === side ? "worldEvent.battleWon" : "worldEvent.battleLost")),
          el(
            "div",
            { class: "end-actions" },
            button(t("intro.goOn"), () => element.close(), "primary"),
          ),
          armies(battle, side),
        );
      });
    },
    close() {
      answer = () => {};
      if (element.open) element.close();
    },
  };
}
