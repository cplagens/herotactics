// A battle on the screen: connects session, battlefield and panel, and keeps what the player has chosen but not
// done yet. Belongs to the entry point, because view and ui do not know each other (ARCHITECTURE §4).
import { createAutomatic } from "./automatic.ts";
import { looksInBattle, portraits, unitLooks } from "./battleLooks.ts";
import { reportEntries } from "./battleReport.ts";
import { legalCommands } from "./core/apply.ts";
import { ringAt } from "./core/battle/closing.ts";
import { driftOf } from "./core/battle/current.ts";
import { dropsAt, harmAt, mendAt } from "./core/battle/effects.ts";
import { type Foreseen, foresee } from "./core/battle/foresee.ts";
import { reachOf } from "./core/battle/reach.ts";
import { everybody, landingsOf } from "./core/battle/reserves.ts";
import { turningAt } from "./core/battle/rhythm.ts";
import { growingAt } from "./core/battle/spreading.ts";
import { findSquad, isStanding, type Side } from "./core/battle/state.ts";
import { strikesAt } from "./core/battle/strikes.ts";
import { gustPerils } from "./core/battle/wind.ts";
import type { BattleCommand, Command } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import { flat } from "./flat.ts";
import { knowsHow, movedByHand } from "./handHint.ts";
import type { Models } from "./models.ts";
import { musicChannel, playMusic, stopMusic } from "./music.ts";
import { chosenDetail, chosenSpeed, writeSetting } from "./platform/settings.ts";
import { createHistory } from "./session/history.ts";
import type { Session } from "./session/session.ts";
import type { WorkerAi } from "./session/workerAi.ts";
import { openSounds } from "./sounds.ts";
import type { StoryPack } from "./story/types.ts";
import { battleScreen, type Detail } from "./ui/battle/battleScreen.ts";
import {
  type Action,
  actionOf,
  BASIC,
  commandAt,
  commandsOf,
  heals,
  onlyEnd,
  sameAction,
  targetHex,
  wishAt,
} from "./ui/battle/choice.ts";
import type { Info } from "./ui/battle/infoText.ts";
import { unitLetters } from "./ui/battle/names.ts";
import { previewMarks } from "./ui/battle/preview.ts";
import type { ReportEntry } from "./ui/battle/reportText.ts";
import { amountsText } from "./ui/world/worldEventText.ts";
import type { Frame } from "./view/beats.ts";
import { createDirector } from "./view/director.ts";
import type { BattlePicture, BattleViewOptions } from "./view/game.ts";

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
  /** The figure is being carried there. */
  readonly carried: boolean;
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
  carried: false,
  followUp: null,
  advice: null,
};
/** Always the same ones, so that the board sees at once that nothing has changed. */
const UNMARKED = { targets: [], healed: [], chosen: null, reach: null, preview: null };

export type BattleFrame = {
  readonly title: string;
  /** Leaves the battle. */
  readonly back: HTMLElement;
  /** What the button says once it is decided. */
  readonly done: string;
  /** The same after a defeat, if it leads somewhere else. */
  readonly lost?: string;
  readonly onDone: () => void;
  /** Squads with a name of their own, by id. */
  readonly called?: ReadonlyMap<string, string>;
  /** What the player wants to keep in mind. */
  readonly note?: string;
  /** Shows the battle in three dimensions. */
  readonly models?: Models | null;
  /** Id of the map. */
  readonly place?: string | undefined;
  readonly onError: (error: unknown) => void;
};

/** The session has a battle and stays the business of the caller, also its end. */
export function openBattle(
  story: StoryPack,
  session: Session,
  ai: WorkerAi,
  { onDone, onError, models = null, place, ...frameOf }: BattleFrame,
): OpenBattle {
  const letters = unitLetters(story);
  const { battle: first } = session.view().state;
  const looks = looksInBattle(story, unitLooks(story, letters), first ? everybody(first) : []);
  let choice = NOTHING;
  const history = createHistory(session.view());
  let report: readonly ReportEntry[] | null = null;
  let draw = (_picture: BattlePicture) => {};
  let turn = (_steps: number) => {};
  let setDetail = (_detail: Detail) => {};
  const sounds = openSounds(story);

  // What the player sees. The session can be ahead of it while events are played.
  let shown = session.view();
  let frame: Frame | null = null;
  let speed = chosenSpeed();
  const director = createDirector(shown, {
    speed,
    onEvents: (events) => screen.tell(battleNow(), events),
    onBeat: (beat, pace) => sounds?.beat(beat, pace),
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
      goOn();
    },
  });

  /** What happens by itself, now that the player sees the latest state. */
  const goOn = () => {
    automatic.go();
    // Nobody should have to press a button where there is nothing to decide
    const end = automatic.has(shown.viewer) ? null : onlyEnd(shown.legal);
    if (end) send(end);
    if (shown.state.battle?.winner) lookBack();
  };

  const lookBack = () => {
    const { state, viewer } = shown;
    const { winner, sides } = state.battle ?? {};
    // Silence for the moment that decides it
    if (winner) stopMusic();
    if (winner) sounds?.play(sides?.[winner] === viewer ? "win" : "lose");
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
    const { action, hex, command, followUp, advice, passing, carried } = choice;
    const commands = commandsOf(story, battle, action, shown.legal);
    const targets = commands.flatMap((legal) => targetHex(battle, legal) ?? []);
    const healed = commands.flatMap((legal) => (heals(story, battle, legal) ? [legal.target] : []));
    const squad = battle.squads.find((other) => hex && isStanding(other) && sameHex(other.hex, hex)) ?? null;
    // Besides an ability or a spell it would only cover what those do
    const ending = command?.type === "endTurn";
    const asked = squad && !battle.winner && (!command || command.type === "attack" || ending);
    const reach = asked ? { ...reachOf(story, battle, squad), faction: battle.sides[squad.side] } : null;
    const picture = {
      battle,
      targets: reach ? [] : targets,
      healed: reach ? [] : healed,
      closing: battle.winner
        ? []
        : [
            ...ringAt(story, battle, battle.round + 1),
            ...strikesAt(battle, battle.round),
            ...turningAt(story, battle, battle.round).map(({ hex: turning }) => turning),
            ...growingAt(story, battle, battle.round).map(({ hex: growing }) => growing),
            ...gustPerils(story, battle, battle.round),
          ],
      landings: battle.winner
        ? []
        : landingsOf(story, battle).map((one) => ({ hex: one.hex, faction: battle.sides[one.squad.side] })),
      chosen: hex,
      reach,
      preview: null,
      motion: null,
    };
    if (battle.winner) return { info: { kind: "ended", report }, picture };
    if (automatic.has(shown.viewer))
      return { info: { kind: "automatic" }, picture: { ...picture, targets: [], healed: [] } };
    if (advice) return { info: { kind: advice }, picture };
    if (!hex && !command && shown.active !== shown.viewer) return { info: { kind: "waiting" }, picture };
    if (!hex && !command)
      return { info: { kind: "hint", known: knowsHow(), targets: targets.length > 0 }, picture };
    if (!command) {
      if (!hex) return { info: { kind: "waiting" }, picture };
      const wish = wishAt(story, battle, action, hex);
      const answer = wish && session.preview(wish);
      const refusal = answer && !answer.ok ? answer.reason : null;
      return { info: { kind: "hex", hex, refusal }, picture };
    }
    const result = session.preview(command);
    if (!result.ok)
      return { info: hex ? { kind: "hex", hex, refusal: result.reason } : { kind: "waiting" }, picture };
    const { events } = result;
    const mover = findSquad(battle, battle.active);
    // Where it is then, and not where it was sent: a gate may be in between
    const rests = mover && result.state.battle && findSquad(result.state.battle, mover.id);
    const goes = command.type === "moveSquad" && rests ? { to: rests.hex, squad: mover } : null;
    const lasts = command.type === "moveSquad" && !onlyEnd(legalCommands(story, result.state, shown.viewer));
    const ends = ending ? "now" : command.type !== "moveSquad" || lasts ? null : "then";
    // What the current does with it at the end of the turn, as far as nobody changes anything before
    const flow = goes && result.state.battle ? driftOf(story, result.state.battle) : [];
    return {
      info: {
        kind: "preview",
        events,
        followUp,
        target: asked ? squad : null,
        to: command.type === "moveSquad" ? command.to : null,
        ends,
        harm: goes ? harmAt(story, battle, goes.to) : 0,
        mends: goes ? mendAt(story, battle, goes.to, goes.squad) : 0,
        drops: goes !== null && dropsAt(story, battle, goes.to),
        flow,
        by: command.type === "giveOrder" ? "press" : carried ? "drop" : passing ? "click" : "tap",
      },
      picture: { ...picture, preview: previewMarks(battle, [...events, ...flow]) },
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

  const sendByHand = (command: BattleCommand) => {
    movedByHand();
    send(command);
  };

  /** Whoever goes on on the board has thought better of the order. */
  const onBoard = (): Action => (choice.action.kind === "order" ? BASIC : choice.action);

  /** Carried back to where it stands, a figure stays, and does not end its turn. */
  const carry = (hex: Hex | null): BattleCommand | null => {
    const action = onBoard();
    const from = activeHex();
    const home = hex !== null && from !== null && sameHex(hex, from);
    const command = hex && !home ? commandAt(story, battleNow(), action, shown.legal, hex) : null;
    choose({ ...NOTHING, action, hex: home ? null : hex, command, carried: true });
    return command;
  };
  const activeHex = (): Hex | null => {
    const { squads, active } = battleNow();
    return squads.find(({ id }) => id === active)?.hex ?? null;
  };

  const pick = (hex: Hex | null, passing: boolean) => {
    const action = onBoard();
    const command = hex && commandAt(story, battleNow(), action, shown.legal, hex);
    choose({ ...NOTHING, action, hex, command, passing });
  };

  /** Shows the first command of a suggested turn as if the player had chosen it, and tells the rest. */
  const suggest = ([command, second]: readonly BattleCommand[]) => {
    if (command?.type === "giveOrder")
      return choose({ ...NOTHING, action: actionOf(command), command, followUp: [] });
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
    skip();
    return true;
  };

  const skip = () => {
    sounds?.hush();
    director.skip();
  };

  const automatic = createAutomatic({
    choose: ai.choose,
    // A decided battle stays on the screen until the player has seen enough of it
    shown: () => (director.playing() || shown.state.battle?.winner ? null : shown),
    send,
    onError,
  });

  const { sides } = battleNow();
  const pictures = models
    ? (unit: string, side: Side) => models.picture(unit, sides[side])
    : portraits(story, sides, looks);
  const screen = battleScreen(
    story,
    frameOf,
    letters,
    pictures,
    {
      speed,
      sound: sounds?.channel() ?? null,
      music: musicChannel(story),
      detail: models && chosenDetail(),
    },
    {
      onAction(action) {
        if (skipped()) return;
        const again = sameAction(action, choice.action);
        if (action.kind !== "order") return choose({ ...NOTHING, action: again ? BASIC : action });
        const command = shown.legal.find(({ type }) => type === "giveOrder");
        if (again && command) send(command);
        else
          choose({
            ...NOTHING,
            action: again ? BASIC : action,
            command: again ? null : ((command as BattleCommand) ?? null),
          });
      },
      onInspect(hex) {
        if (!skipped()) choose({ ...NOTHING, action: choice.action, hex });
      },
      onNext() {
        if (skipped()) return;
        const battle = battleNow();
        const commands = commandsOf(story, battle, choice.action, shown.legal);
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
      onBoon(boon) {
        const command = shown.legal.find((one) => one.type === "takeBoon" && one.boon === boon);
        if (command && !skipped()) send(command);
      },
      onPlain(wanted) {
        if (skipped()) return;
        const command = shown.legal.find(({ type }) => type === wanted);
        if (command) send(command);
      },
      onDone,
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
        if (speed === 0) sounds?.hush();
        director.setSpeed(next);
      },
      onDetail(next) {
        writeSetting("detail", next);
        setDetail(next);
      },
      // Only another view of the same moment: neither skips an animation nor drops a choice
      onTurn: (by) => turn(by),
    },
  );

  return {
    element: screen.element,
    start() {
      session.subscribe(history.add);
      session.subscribe(director.add);
      const options: BattleViewOptions = {
        parent: screen.boardArea,
        ...{ theme: story.look.theme, place },
        picture: read().picture,
        units: looks,
        lootText: (loot) => amountsText(story, loot, true),
        onTap(hex) {
          if (skipped()) return;
          const { command, passing } = choice;
          // After a move the mouse still rests on the squad: the click that ends its turn must be meant
          const stray = passing && command?.type === "endTurn";
          if (hex && command && choice.hex && sameHex(hex, choice.hex) && !stray) sendByHand(command);
          else pick(hex, false);
        },
        onAim(hex) {
          if (skipped()) return;
          if (hex) pick(hex, false);
          else choose(NOTHING);
        },
        onPoint(hex) {
          if (director.playing() || automatic.has(shown.viewer)) return;
          if (hex) pick(hex, true);
          else if (choice.passing) choose({ ...NOTHING, action: choice.action });
        },
        onGrab(touches) {
          const mine = shown.active === shown.viewer && !battleNow().winner;
          const hex = mine && !director.playing() && !automatic.has(shown.viewer) ? activeHex() : null;
          return hex && touches(hex) ? hex : null;
        },
        onCarry: (hex) => void carry(hex),
        onDrop(hex) {
          const command = carry(hex);
          if (command) sendByHand(command);
          else choose({ ...choice, carried: false });
        },
        // What lies over the field grows with the letters (style.css)
        insets: { top: 50 * letterSize(), bottom: 24 * letterSize() },
        onTick: director.tick,
        still: () => speed === 0,
      };
      const solid = models?.show(options);
      const board = solid ?? flat().showBattle(options);
      if (solid) {
        setDetail = solid.setDetail;
        setDetail(chosenDetail());
      }
      draw = board.show;
      turn = board.turn;
      screen.update(shown);
      choose(NOTHING);
      session.start();
      // The enemy is heard first: that is what changes from battle to battle
      const { viewer } = shown;
      playMusic(story, sides.attacker === viewer ? [sides.defender, viewer] : [sides.attacker, viewer]);
      // A saved battle goes on where it was left
      goOn();
      return () => {
        sounds?.hush();
        stopMusic();
        board.close();
      };
    },
  };
}

/** How much larger than on a phone all texts are. */
const letterSize = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
