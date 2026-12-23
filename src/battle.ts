// A battle on the screen: connects session, battlefield and panel, and keeps what the player has chosen but not
// done yet. Belongs to the entry point, because view and ui do not know each other (ARCHITECTURE §4).
import { createAutomatic } from "./automatic.ts";
import { portraits, unitLooks } from "./battleLooks.ts";
import { reportEntries } from "./battleReport.ts";
import { legalCommands } from "./core/apply.ts";
import { type Foreseen, foresee } from "./core/battle/foresee.ts";
import { battleGame } from "./core/battle/fromStory.ts";
import { reachOf } from "./core/battle/reach.ts";
import { isStanding } from "./core/battle/state.ts";
import type { BattleCommand, Command } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { createHistory } from "./session/history.ts";
import { localSession } from "./session/local.ts";
import { workerAi } from "./session/workerAi.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import { battleScreen, type Speed } from "./ui/battle/battleScreen.ts";
import {
  type Action,
  actionOf,
  BASIC,
  commandAt,
  commandsOf,
  onlyEnd,
  sameAction,
  targetHex,
  wishAt,
} from "./ui/battle/choice.ts";
import type { Info } from "./ui/battle/infoText.ts";
import { unitLetters } from "./ui/battle/names.ts";
import { previewMarks } from "./ui/battle/preview.ts";
import type { ReportEntry } from "./ui/battle/reportText.ts";
import type { Opponent } from "./ui/battle/setupScreen.ts";
import type { Frame } from "./view/beats.ts";
import { createDirector } from "./view/director.ts";
import { type BattlePicture, showBattle } from "./view/game.ts";

export type OpenBattle = {
  readonly element: HTMLElement;
  /** Call once the element is in the page. Returns the function that ends the battle. */
  readonly start: () => () => void;
};

type Choice = {
  readonly action: Action;
  /** The hex asked about. */
  readonly hex: Hex | null;
  /** What a second tap on it does. */
  readonly command: BattleCommand | null;
  /** The mouse only passes over it: goes away with the mouse. */
  readonly passing: boolean;
  /** Set if the AI has suggested the command: what it would do right after. */
  readonly followUp: readonly Foreseen[] | null;
  /** Without a command: the AI is still thinking, or suggests something without a target. */
  readonly advice: "advising" | "adviseEnd" | "adviseDefend" | "adviseWait" | null;
};
const NOTHING: Choice = {
  action: BASIC,
  hex: null,
  command: null,
  passing: false,
  followUp: null,
  advice: null,
};
/** Always the same ones, so that the board sees at once that nothing has changed. */
const UNMARKED = { targets: [], chosen: null, reach: null, preview: null };

function startSpeed(): Speed {
  const stored = readSetting("speed");
  if (stored === "0" || stored === "1" || stored === "2") return Number(stored) as Speed;
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
}

export function openBattle(
  story: StoryPack,
  def: BattleDef,
  opponent: Opponent,
  { onAgain, onError }: { readonly onAgain: () => void; readonly onError: (error: unknown) => void },
): OpenBattle {
  const together = opponent === "human";
  const ai = workerAi(story);
  const session = localSession({
    rules: story,
    state: battleGame(story, def, {
      controllers: { [def.attacker.faction]: "human", [def.defender.faction]: together ? "human" : "ai" },
      difficulty: together ? "normal" : opponent,
      seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 0,
    }),
    ai: ai.choose,
    onError,
  });
  const letters = unitLetters(story);
  const looks = unitLooks(story, letters);
  let choice = NOTHING;
  const history = createHistory(session.view());
  let report: readonly ReportEntry[] | null = null;
  let draw = (_picture: BattlePicture) => {};
  let turn = (_steps: number) => {};

  // What the player sees. The session can be ahead of it while events are played.
  let shown = session.view();
  let frame: Frame | null = null;
  let speed = startSpeed();
  const director = createDirector(shown, {
    speed,
    onEvents: (events) => screen.tell(battleNow(), events),
    onFrame(next) {
      const begins = frame === null;
      frame = next;
      if (begins) choose(NOTHING);
      else draw({ ...UNMARKED, battle: next.battle, motion: next });
    },
    onShown(update) {
      shown = update.view;
      frame = null;
      if (update.undone) screen.tellUndone();
      screen.update(shown);
      screen.setAutomatic(automatic.has(shown.viewer));
      choose(NOTHING);
      automatic.go();
      // Nobody should have to press a button where there is nothing to decide
      const end = automatic.has(shown.viewer) ? null : onlyEnd(shown.legal);
      if (end) send(end);
      if (shown.state.battle?.winner) lookBack();
    },
  });

  const lookBack = () => {
    const { state, viewer } = shown;
    const side = state.battle?.sides.attacker === viewer ? "attacker" : "defender";
    const turns = history.turns();
    ai.report(turns, side).then((points) => {
      report = reportEntries(story, state, turns, points, side);
      choose(choice);
    }, onError);
  };

  const battleNow = () => {
    const { battle } = shown.state;
    if (!battle) throw new Error("The session has no battle");
    return battle;
  };

  /** What the choice means: one preview for the board and the panel. */
  const read = (): { info: Info; picture: BattlePicture } => {
    if (frame) {
      return { info: { kind: "playing" }, picture: { ...UNMARKED, battle: frame.battle, motion: frame } };
    }
    const battle = battleNow();
    const { action, hex, command, followUp, advice } = choice;
    const targets = commandsOf(action, shown.legal).flatMap((legal) => targetHex(battle, legal) ?? []);
    const squad = battle.squads.find((other) => hex && isStanding(other) && sameHex(other.hex, hex)) ?? null;
    // Besides an ability or a spell it would only cover what those do
    const ending = command?.type === "endTurn";
    const asked = squad && !battle.winner && (!command || command.type === "attack" || ending);
    const reach = asked ? { ...reachOf(story, battle, squad), faction: battle.sides[squad.side] } : null;
    const picture = {
      battle,
      targets: reach ? [] : targets,
      chosen: hex,
      reach,
      preview: null,
      motion: null,
    };
    if (battle.winner) return { info: { kind: "ended", report }, picture };
    if (automatic.has(shown.viewer))
      return { info: { kind: "automatic" }, picture: { ...picture, targets: [] } };
    if (advice) return { info: { kind: advice }, picture };
    if (!hex) return { info: { kind: shown.active === shown.viewer ? "hint" : "waiting" }, picture };
    if (!command) {
      const wish = wishAt(action, battle, hex);
      const answer = wish && session.preview(wish);
      const refusal = answer && !answer.ok ? answer.reason : null;
      return { info: { kind: "hex", hex, refusal }, picture };
    }
    const result = session.preview(command);
    if (!result.ok) return { info: { kind: "hex", hex, refusal: result.reason }, picture };
    const { events } = result;
    const lasts = command.type === "moveSquad" && !onlyEnd(legalCommands(story, result.state, shown.viewer));
    const ends = ending ? "now" : command.type !== "moveSquad" || lasts ? null : "then";
    return {
      info: { kind: "preview", events, followUp, target: asked ? squad : null, ends },
      picture: { ...picture, preview: previewMarks(battle, events) },
    };
  };

  const choose = (next: Choice) => {
    choice = next;
    const { info, picture } = read();
    screen.choose(next.action, info);
    draw(picture);
  };

  const send = (command: Command) => {
    // At once, so that a second tap does not send it again
    choose(NOTHING);
    session.send(command).catch(onError);
  };

  const pick = (hex: Hex | null, passing: boolean) => {
    const { action } = choice;
    const command = hex && commandAt(action, battleNow(), shown.legal, hex);
    choose({ ...NOTHING, action, hex, command, passing });
  };

  /** Shows the first command of a suggested turn as if the player had chosen it, and tells the rest. */
  const suggest = ([command, second]: readonly BattleCommand[]) => {
    const hex = command && targetHex(battleNow(), command);
    if (!command || !hex) {
      const end = battleNow().moved ? "adviseEnd" : "adviseDefend";
      return choose({ ...NOTHING, advice: command?.type === "wait" ? "adviseWait" : end });
    }
    const first = session.preview(command);
    const after = first.ok && second ? foresee(story, first.state, second) : null;
    const followUp = after?.ok ? after.events : [];
    choose({ ...NOTHING, action: actionOf(command), hex, command, followUp });
  };

  /**
   * While something is played, any input only skips it: what it was meant for may be gone by then. While the AI plays
   * for this person, there is nothing else to do either.
   */
  const skipped = () => {
    if (!director.playing()) return automatic.has(shown.viewer);
    director.skip();
    return true;
  };

  const automatic = createAutomatic({
    choose: ai.choose,
    shown: () => (director.playing() ? null : shown),
    send,
    onError,
  });

  const screen = battleScreen(story, def, letters, portraits(story, battleNow().sides, looks), speed, {
    onAction(action) {
      if (!skipped()) choose({ ...NOTHING, action: sameAction(action, choice.action) ? BASIC : action });
    },
    onInspect(hex) {
      if (!skipped()) choose({ ...NOTHING, action: choice.action, hex });
    },
    onNext() {
      if (skipped()) return;
      const battle = battleNow();
      const commands = commandsOf(choice.action, shown.legal);
      const at = choice.command ? commands.findIndex((command) => sameTarget(command, choice.hex)) : -1;
      const command = commands[(at + 1) % commands.length];
      if (command) {
        choose({ ...NOTHING, action: choice.action, command, hex: targetHex(battle, command) });
      }
      function sameTarget(candidate: BattleCommand, hex: Hex | null): boolean {
        const target = targetHex(battle, candidate);
        return target !== null && hex !== null && sameHex(target, hex);
      }
    },
    onAdvise() {
      if (skipped() || shown.legal.length === 0 || choice.advice === "advising") return;
      const asked = shown;
      choose({ ...NOTHING, advice: "advising" });
      ai.advise(asked.state).then((commands) => {
        // The player may have gone on meanwhile
        if (shown === asked && !director.playing()) suggest(commands);
      }, onError);
    },
    onConfirm() {
      if (!skipped() && choice.command) send(choice.command);
    },
    onUndo() {
      if (skipped() || !shown.canUndo) return;
      choose(NOTHING);
      session.undo().catch(onError);
    },
    onPlain(wanted) {
      if (skipped()) return;
      const command = shown.legal.find(({ type }) => type === wanted);
      if (command) send(command);
    },
    onAgain,
    onAutomatic() {
      const { viewer } = shown;
      automatic.toggle(viewer);
      screen.setAutomatic(automatic.has(viewer));
      // An animation goes on, and what follows it looks at the change by itself
      if (director.playing()) return;
      choose(NOTHING);
      automatic.go();
    },
    onSpeed(next) {
      writeSetting("speed", String(next));
      speed = next;
      director.setSpeed(next);
    },
    // Only another view of the same moment: neither skips an animation nor drops a choice
    onTurn: (by) => turn(by),
  });

  return {
    element: screen.element,
    start() {
      session.subscribe(history.add);
      session.subscribe(director.add);
      const board = showBattle({
        parent: screen.boardArea,
        theme: story.look.theme,
        picture: read().picture,
        units: looks,
        onTap(hex) {
          if (skipped()) return;
          const { command, passing } = choice;
          // After a move the mouse still rests on the squad: the click that ends its turn must be meant
          const stray = passing && command?.type === "endTurn";
          if (hex && command && choice.hex && sameHex(hex, choice.hex) && !stray) send(command);
          else pick(hex, false);
        },
        onPoint(hex) {
          if (director.playing() || automatic.has(shown.viewer)) return;
          if (hex) pick(hex, true);
          else if (choice.passing) choose({ ...NOTHING, action: choice.action });
        },
        onTick: director.tick,
        still: () => speed === 0,
      });
      draw = board.show;
      turn = board.turn;
      screen.update(shown);
      choose(NOTHING);
      session.start();
      return () => {
        session.close();
        ai.close();
        board.close();
      };
    },
  };
}
