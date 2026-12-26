// The moment before a battle: the player puts the own squads where they shall begin, and sees what the others could do from
// where they stand. Belongs to the entry point, like battle.ts.
import type { BattleFrame, OpenBattle } from "./battle.ts";
import { looksInBattle, portraits, unitLooks } from "./battleLooks.ts";
import { arrange, zoneOf } from "./core/battle/arrange.ts";
import { appoint } from "./core/battle/captain.ts";
import { reachOf } from "./core/battle/reach.ts";
import { everybody, landingsOf } from "./core/battle/reserves.ts";
import type { BattleState, Side, Squad } from "./core/battle/state.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import type { GameState } from "./core/state.ts";
import { flat } from "./flat.ts";
import { playMusic, stopMusic } from "./music.ts";
import { chosenDetail } from "./platform/settings.ts";
import type { StoryPack } from "./story/types.ts";
import { arrangeScreen } from "./ui/battle/arrangeScreen.ts";
import { unitLetters } from "./ui/battle/names.ts";
import type { BattlePicture, BattleViewOptions } from "./view/game.ts";

const SIDE: Side = "attacker";

/** One alone has nothing to arrange. */
export const canArrange = ({ battle }: GameState): boolean =>
  (battle?.squads.filter(({ side }) => side === SIDE).length ?? 0) > 1;

export function openArrange(
  story: StoryPack,
  state: GameState,
  { models = null, place, called, note, title, back }: BattleFrame,
  onBegin: (state: GameState) => void,
): OpenBattle {
  const { battle: before } = state;
  if (!before) throw new Error("Nothing to arrange without a battle");
  const letters = unitLetters(story);
  const looks = looksInBattle(story, unitLooks(story, letters), everybody(before));
  const { sides } = before;
  let battle: BattleState = before;
  /** Whose new place is being chosen. */
  let held: Squad | null = null;
  let asked: Hex | null = null;
  let draw = (_picture: BattlePicture) => {};
  let turn = (_steps: number) => {};

  const at = (hex: Hex) => battle.squads.find((squad) => sameHex(squad.hex, hex));
  const own = (hex: Hex) => {
    const squad = at(hex);
    return squad?.side === SIDE ? squad : null;
  };
  const isMine = (hex: Hex) => zoneOf(story, battle, SIDE).some((one) => sameHex(one, hex));
  const picture = (): BattlePicture => {
    const foe = asked && !held ? at(asked) : undefined;
    const reach = foe ? { ...reachOf(story, battle, foe), faction: sides[foe.side] } : null;
    // A squad on a marked hex would look like somebody to attack
    const zone = reach ? [] : zoneOf(story, battle, SIDE).filter((hex) => !at(hex));
    const landings = landingsOf(story, battle).map(({ hex, squad }) => ({ hex, faction: sides[squad.side] }));
    return { battle, targets: zone, healed: [], landings, chosen: asked, reach, preview: null, motion: null };
  };
  const show = () => {
    draw(picture());
    // Where the own squads stand the ground says nothing that matters now, and the card would lie on the figures
    const about = asked && (at(asked) || (!held && !isMine(asked))) ? asked : null;
    const canLead = held !== null && appoint(battle, held.id) !== null;
    screen.update({ battle, asked: about, held: held !== null, canLead, changed: battle !== before });
  };
  /** Whether the held squad could go there. */
  const put = (hex: Hex): boolean => {
    const after = held && arrange(story, battle, held.id, hex);
    if (after) battle = after;
    return after !== null;
  };
  const ask = (hex: Hex | null) => {
    held = hex && own(hex);
    asked = hex;
    show();
  };
  const tap = (hex: Hex | null) => {
    // Again on the same: put it down where it is
    if (!hex || (held && sameHex(hex, held.hex))) return ask(null);
    if (!held || !put(hex)) return ask(hex);
    ask(null);
  };

  const pictures = models
    ? (unit: string, side: Side) => models.picture(unit, sides[side])
    : portraits(story, sides, looks);
  const told = { ...story, ...(called && { called }), ...(note && { note }) };
  const screen = arrangeScreen(told, { title, back }, letters, pictures, {
    inspect: ask,
    appoint() {
      battle = (held && appoint(battle, held.id)) ?? battle;
      ask(null);
    },
    reset() {
      battle = before;
      ask(null);
    },
    begin: () => onBegin({ ...state, battle }),
    turn: (by) => turn(by),
  });

  return {
    element: screen.element,
    start() {
      const options: BattleViewOptions = {
        parent: screen.boardArea,
        ...{ theme: story.look.theme, place },
        picture: picture(),
        units: looks,
        onTap: tap,
        onAim(hex) {
          asked = hex;
          if (!hex) held = null;
          show();
        },
        // Nothing is decided by pointing here
        onPoint: () => {},
        onGrab(touches) {
          const squad = battle.squads.find((one) => one.side === SIDE && touches(one.hex));
          if (!squad) return null;
          ask(squad.hex);
          return squad.hex;
        },
        onCarry(hex) {
          asked = hex;
          show();
        },
        onDrop(hex) {
          // Let go where it was: that is a tap, and the figure stays in hand
          if (hex && held && sameHex(hex, held.hex)) return ask(hex);
          if (hex) put(hex);
          ask(null);
        },
        // The own squads stand where the card is, and none of them may be hidden now
        insets: { top: 50, bottom: 84 },
        onTick: () => {},
        still: () => true,
      };
      const solid = models?.show(options);
      const board = solid ?? flat().showBattle(options);
      solid?.setDetail(chosenDetail());
      draw = board.show;
      turn = board.turn;
      show();
      screen.focus();
      playMusic(story, [sides.defender, sides.attacker]);
      return () => {
        stopMusic();
        board.close();
      };
    },
  };
}
