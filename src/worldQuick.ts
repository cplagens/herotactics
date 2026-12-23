// What comes before a battle on the world map: the forecast, and the choice to play it or to let the AI do it
// (GAME_DESIGN §6). Belongs to the entry point, like world.ts.
import type { Side } from "./core/battle/state.ts";
import type { Session, SessionView } from "./session/session.ts";
import type { WorkerAi } from "./session/workerAi.ts";
import type { StoryPack } from "./story/types.ts";
import { battleIntro, type Trial } from "./ui/world/battleIntro.ts";
import type { UnitPicture } from "./ui/world/worldInfo.ts";

/** Each takes about half a second on a computer, a few on a phone. They come in one after another. */
const TRIALS = 5;

export type WorldQuick = {
  readonly element: HTMLElement;
  /** Whether the AI plays the battle: then every update of it belongs to `ended`. */
  readonly runs: () => boolean;
  /** Answers true if the player wants to play the battle that has just begun. */
  readonly ask: (begun: SessionView) => Promise<boolean>;
  /** An update of the quick battle. Once it is decided, waits until the player has seen the result. */
  readonly ended: (view: SessionView) => Promise<void>;
  readonly close: () => void;
};

export function worldQuick(
  story: StoryPack,
  session: Session,
  ai: WorkerAi,
  picture: UnitPicture,
  onError: (error: unknown) => void,
): WorldQuick {
  const page = battleIntro(story, picture);
  let running = false;
  let closed = false;
  const sideOf = ({ viewer, state: { battle } }: SessionView): Side =>
    battle?.sides.attacker === viewer ? "attacker" : "defender";

  return {
    element: page.element,
    runs: () => running,
    async ask(begun) {
      const { battle } = begun.state;
      if (!battle) return false;
      const side = sideOf(begun);
      let chosen = false;
      const guess = async () => {
        const trials: Trial[] = [];
        page.forecast(trials, TRIALS);
        while (trials.length < TRIALS) {
          const trial = await ai.tryOut(begun.state, side, trials.length);
          // Nobody waits for it any more, and the AI has to think about the battle itself
          if (chosen || closed) return;
          trials.push(trial);
          page.forecast(trials, TRIALS);
        }
      };
      const answer = page.ask(battle, side);
      guess().catch(onError);
      const choice = await answer;
      chosen = true;
      if (choice === "fight") return true;
      running = true;
      session.quick().catch(onError);
      return false;
    },
    async ended(view) {
      const { battle } = view.state;
      if (!battle?.winner) return;
      await page.result(battle, sideOf(view));
      running = false;
      // Whoever has begun it ends it (D27)
      if (sideOf(view) === "attacker" && !closed) session.send({ type: "closeBattle" }).catch(onError);
    },
    close() {
      closed = true;
      page.close();
    },
  };
}
