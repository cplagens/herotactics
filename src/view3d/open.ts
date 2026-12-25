// Opens the battlefield in three dimensions. The only file that the entry point needs from this layer, loaded when a
// story has models.
import type { Hex } from "../core/hex.ts";
import { hexKey, sameHex } from "../core/hex.ts";
import type { BattleView } from "../view/game.ts";
import { Gestures } from "../view/gestures.ts";
import { hexTowards, isArrow } from "../view/hexKeys.ts";
import { hexCentre, type Point, TURN_STEP } from "../view/hexLayout.ts";
import { Board, type BoardOptions } from "./Board.ts";
import type { Detail } from "./quality.ts";

export { readKit } from "./kit.ts";
export { painter } from "./portraits.ts";
export type { Detail } from "./quality.ts";

export type BattleView3d = BattleView & {
  /** How much the picture may cost. */
  readonly setDetail: (detail: Detail) => void;
};

export function showBattle3d({
  parent,
  ...options
}: BoardOptions & { readonly parent: HTMLElement }): BattleView3d {
  const board = new Board(parent, options);
  const { eye } = board;
  const stop = listen(parent, board, options);
  const observer = new ResizeObserver(() => board.resize(parent.clientWidth, parent.clientHeight));
  observer.observe(parent);

  let last = performance.now();
  let running = requestAnimationFrame(function draw(now) {
    running = requestAnimationFrame(draw);
    const passed = Math.max(0, now - last);
    last = now;
    board.update(passed);
  });
  return {
    show: (picture) => board.present(picture),
    setDetail: (detail) => board.setDetail(detail),
    turn: (steps) => {
      board.hover(null);
      eye.turn(steps);
    },
    close() {
      cancelAnimationFrame(running);
      observer.disconnect();
      stop();
      board.close();
    },
  };
}

/** Radians for each pixel that the mouse moves with the right button held: across a window it is about half a turn. */
const SPIN = 0.006;

/** Fingers, mouse and keys, as on the drawn board. Returns the function that ends it. */
function listen(parent: HTMLElement, board: Board, options: BoardOptions): () => void {
  const { eye } = board;
  /** The hex under the figure that is being carried. */
  let over: Hex | null = null;
  /** Where on the screen a way up or down by key has begun. */
  let column: number | null = null;
  const gestures = new Gestures({
    onPan: (dx, dy) => eye.pan(dx, dy),
    onZoom: (at, factor) => eye.zoom(at, factor),
    onTwist: (at, by) => eye.spin(by, at),
    onTap: (at) => options.onTap(board.fieldAt(at)?.hex ?? null),
    onGrab(at) {
      over = options.onGrab((hex) => board.isOnFigure(hex, at) || same(board.fieldAt(at)?.hex ?? null, hex));
      return over !== null;
    },
    onCarry(at) {
      const hex = board.fieldAt(at)?.hex ?? null;
      if (same(hex, over)) return;
      over = hex;
      options.onCarry(hex);
    },
    onDrop: (at) => options.onDrop((at && board.fieldAt(at)?.hex) ?? null),
  });
  const placeOf = (event: MouseEvent): Point => {
    const { left, top } = parent.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };

  const ends = new AbortController();
  const on = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    handle: (event: HTMLElementEventMap[Name]) => void,
    passive = true,
  ) => parent.addEventListener(name, handle, { signal: ends.signal, passive });

  /** Where the mouse was last while it turns the field: with the right button, or with Shift on a touchpad. */
  let spinning: number | null = null;
  on("pointerdown", (event) => {
    const mouse = event.pointerType === "mouse";
    if (!mouse) board.hover(null);
    if (mouse && !gestures.active && (event.button === 2 || (event.button === 0 && event.shiftKey))) {
      board.hover(null);
      spinning = event.clientX;
      parent.setPointerCapture(event.pointerId);
      return;
    }
    if (mouse && event.button !== 0) return;
    parent.setPointerCapture(event.pointerId);
    gestures.down(event.pointerId, placeOf(event));
  });
  on("contextmenu", (event) => event.preventDefault(), false);
  on("pointermove", (event) => {
    if (spinning !== null && event.pointerType === "mouse") {
      eye.spin((spinning - event.clientX) * SPIN, null);
      spinning = event.clientX;
      return;
    }
    gestures.move(event.pointerId, placeOf(event));
    if (event.pointerType === "mouse" && !gestures.active) board.hover(board.fieldAt(placeOf(event)));
  });
  // Let go over a button: what lies hidden under it cannot be meant
  on("pointerup", (event) => {
    if (event.pointerType === "mouse") spinning = null;
    const under = document.elementFromPoint(event.clientX, event.clientY);
    gestures.up(event.pointerId, placeOf(event), under !== null && !parent.contains(under));
  });
  on("pointercancel", (event) => {
    spinning = null;
    gestures.up(event.pointerId, placeOf(event), true);
  });
  on("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !gestures.active) board.hover(null);
  });
  on(
    "wheel",
    (event) => {
      event.preventDefault();
      // Firefox counts in lines. Browsers report a pinch on a touchpad as Ctrl + small steps
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      eye.zoom(placeOf(event), Math.exp(-pixels * (event.ctrlKey ? 0.01 : 0.002)));
    },
    false,
  );

  const press = (key: string): boolean => {
    const from = board.cursor();
    // Hexes lie in rows only from six sides: the keys go by the nearest one
    const angle = Math.round(eye.angle / TURN_STEP) * TURN_STEP;
    if (isArrow(key) && from) {
      const { x } = hexCentre(from, 0, angle);
      column = key === "ArrowUp" || key === "ArrowDown" ? (column ?? x) : null;
      const next = hexTowards(board.fields(), from, key, angle, column ?? x);
      if (next) {
        options.onAim(next);
        eye.lookAt(board.middleOf(next), 0.36);
      }
      return true;
    }
    column = null;
    if (key === "Enter" || key === " ")
      options.onTap(from && (board.fields().get(hexKey(from))?.hex ?? null));
    else if (key === "Escape") options.onAim(null);
    else return false;
    return true;
  };
  /** Nobody has to go to the field first: whatever no button needs belongs to it. */
  const meant = ({ target, key, defaultPrevented }: KeyboardEvent): boolean => {
    if (defaultPrevented || document.querySelector("dialog[open]")) return false;
    if (target === parent || target === document.body) return true;
    return isArrow(key) && target instanceof HTMLButtonElement && !target.closest("details");
  };
  window.addEventListener(
    "keydown",
    (event) => {
      const { key, ctrlKey, metaKey, altKey } = event;
      if (ctrlKey || metaKey || altKey || !meant(event) || !press(key)) return;
      event.preventDefault();
      // After a button was clicked it has the focus, and Enter would press it again
      if (isArrow(key)) parent.focus({ preventScroll: true });
    },
    { signal: ends.signal },
  );
  // These work wherever the focus is
  window.addEventListener(
    "keydown",
    ({ key, repeat, ctrlKey, metaKey, altKey }) => {
      if (repeat || ctrlKey || metaKey || altKey || document.querySelector("dialog[open]")) return;
      const letter = key.toLowerCase();
      if (letter === "q" || letter === "e") eye.turn(letter === "q" ? -1 : 1);
      if (letter === "f") board.showAll();
      const { clientWidth, clientHeight } = parent;
      const middle = { x: clientWidth / 2, y: clientHeight / 2 };
      // "=" lies on the key of the plus on English keyboards
      const nearer = key === "+" || key === "=";
      if (nearer || key === "-") eye.zoom(middle, nearer ? 1.25 : 0.8);
    },
    { signal: ends.signal },
  );
  return () => ends.abort();
}

const same = (a: Hex | null, b: Hex | null) => a === b || (a !== null && b !== null && sameHex(a, b));
