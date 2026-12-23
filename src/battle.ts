// A battle on the screen: connects session, battlefield and panel, and keeps what the player has chosen but not
// done yet. Belongs to the entry point, because view and ui do not know each other (ARCHITECTURE §4).
import { battleGame } from "./core/battle/fromStory.ts";
import type { Command } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import { readSetting, writeSetting } from "./platform/settings.ts";
import { localSession } from "./session/local.ts";
import { workerAi } from "./session/workerAi.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import { battleScreen, type Info, type Speed } from "./ui/battle/battleScreen.ts";
import {
  type Action,
  BASIC,
  commandAt,
  commandsOf,
  sameAction,
  targetHex,
  wishAt,
} from "./ui/battle/choice.ts";
import { unitLetters } from "./ui/battle/names.ts";
import { ownEvents, previewMarks } from "./ui/battle/preview.ts";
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
  readonly command: Command | null;
  /** The mouse only passes over it: goes away with the mouse. */
  readonly passing: boolean;
};
const NOTHING: Choice = { action: BASIC, hex: null, command: null, passing: false };
/** Always the same ones, so that the board sees at once that nothing has changed. */
const UNMARKED = { targets: [], chosen: null, preview: null };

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
  let choice = NOTHING;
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
      screen.update(shown);
      choose(NOTHING);
    },
  });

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
    const { action, hex, command } = choice;
    const targets = commandsOf(action, shown.legal).flatMap((legal) => targetHex(battle, legal) ?? []);
    const picture = { battle, targets, chosen: hex, preview: null, motion: null };
    if (battle.winner) return { info: { kind: "hint" }, picture };
    if (!hex) return { info: { kind: shown.active === shown.viewer ? "hint" : "waiting" }, picture };
    if (!command) {
      const wish = wishAt(action, battle, hex);
      const answer = wish && session.preview(wish);
      const refusal = answer && !answer.ok ? answer.reason : null;
      return { info: { kind: "hex", hex, refusal }, picture };
    }
    const result = session.preview(command);
    if (!result.ok) return { info: { kind: "hex", hex, refusal: result.reason }, picture };
    const events = ownEvents(result.events);
    return {
      info: { kind: "preview", events },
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
    choose({ action, hex, command, passing });
  };

  /** While something is played, any input only skips it: what it was meant for may be gone by then. */
  const skipped = () => {
    if (!director.playing()) return false;
    director.skip();
    return true;
  };

  const screen = battleScreen(story, def, letters, speed, {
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
      if (command) choose({ ...choice, command, hex: targetHex(battle, command), passing: false });
      function sameTarget(candidate: Command, hex: Hex | null): boolean {
        const target = targetHex(battle, candidate);
        return target !== null && hex !== null && sameHex(target, hex);
      }
    },
    onConfirm() {
      if (!skipped() && choice.command) send(choice.command);
    },
    onEndTurn() {
      if (skipped()) return;
      const command = shown.legal.find(({ type }) => type === "endTurn");
      if (command) send(command);
    },
    onAgain,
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
      session.subscribe(director.add);
      const board = showBattle({
        parent: screen.boardArea,
        theme: story.look.theme,
        picture: read().picture,
        units: new Map(
          [...story.units, ...story.heroes].map(({ id, health }) => [
            id,
            { letters: letters.get(id) ?? "?", health },
          ]),
        ),
        onTap(hex) {
          if (skipped()) return;
          const { command } = choice;
          if (hex && command && choice.hex && sameHex(hex, choice.hex)) send(command);
          else pick(hex, false);
        },
        onPoint(hex) {
          if (director.playing()) return;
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
