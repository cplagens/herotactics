// A battle on the screen: connects session, battlefield and panel, and keeps what the player has chosen but not
// done yet. Belongs to the entry point, because view and ui do not know each other (ARCHITECTURE §4).
import { battleGame } from "./core/battle/fromStory.ts";
import type { Command } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import { localSession } from "./session/local.ts";
import type { BattleDef, StoryPack } from "./story/types.ts";
import { battleScreen, type Info } from "./ui/battle/battleScreen.ts";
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

export function openBattle(
  story: StoryPack,
  def: BattleDef,
  { onAgain, onError }: { readonly onAgain: () => void; readonly onError: (error: unknown) => void },
): OpenBattle {
  const session = localSession({
    rules: story,
    // Until there is an AI, whoever sits here plays both sides
    state: battleGame(story, def, { [def.attacker.faction]: "human", [def.defender.faction]: "human" }),
    ai: async () => {
      throw new Error("There is no AI yet");
    },
    onError,
  });
  const letters = unitLetters(story);
  let choice = NOTHING;
  let draw = (_picture: BattlePicture) => {};

  const battleNow = () => {
    const { battle } = session.view().state;
    if (!battle) throw new Error("The session has no battle");
    return battle;
  };

  /** What the choice means: one preview for the board and the panel. */
  const read = (): { info: Info; picture: BattlePicture } => {
    const battle = battleNow();
    const { action, hex, command } = choice;
    const targets = commandsOf(action, session.view().legal).flatMap(
      (legal) => targetHex(battle, legal) ?? [],
    );
    const picture = { battle, targets, chosen: hex, preview: null };
    if (battle.winner || !hex) return { info: { kind: "hint" }, picture };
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
    const command = hex && commandAt(action, battleNow(), session.view().legal, hex);
    choose({ action, hex, command, passing });
  };

  const screen = battleScreen(story, def, letters, {
    onAction: (action) => choose({ ...NOTHING, action: sameAction(action, choice.action) ? BASIC : action }),
    onInspect: (hex) => choose({ ...NOTHING, action: choice.action, hex }),
    onNext() {
      const battle = battleNow();
      const commands = commandsOf(choice.action, session.view().legal);
      const at = choice.command ? commands.findIndex((command) => sameTarget(command, choice.hex)) : -1;
      const command = commands[(at + 1) % commands.length];
      if (command) choose({ ...choice, command, hex: targetHex(battle, command), passing: false });
      function sameTarget(candidate: Command, hex: Hex | null): boolean {
        const target = targetHex(battle, candidate);
        return target !== null && hex !== null && sameHex(target, hex);
      }
    },
    onConfirm() {
      if (choice.command) send(choice.command);
    },
    onEndTurn() {
      const command = session.view().legal.find(({ type }) => type === "endTurn");
      if (command) send(command);
    },
    onAgain,
  });

  return {
    element: screen.element,
    start() {
      session.subscribe(({ events, view }) => {
        screen.update(view, events);
        choose(NOTHING);
      });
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
          const { command } = choice;
          if (hex && command && choice.hex && sameHex(hex, choice.hex)) send(command);
          else pick(hex, false);
        },
        onPoint(hex) {
          if (hex) pick(hex, true);
          else if (choice.passing) choose({ ...NOTHING, action: choice.action });
        },
      });
      draw = board.show;
      screen.update(session.view(), []);
      choose(NOTHING);
      session.start();
      return () => {
        session.close();
        board.close();
      };
    },
  };
}
