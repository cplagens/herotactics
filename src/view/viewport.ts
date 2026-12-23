// Which part of the map is visible, as plain numbers: Phaser's camera only gets the result. All screen values are
// CSS pixels, so that speed and limits are the same on every display.
import type { Box, Point } from "./hexLayout.ts";

export type Size = { readonly width: number; readonly height: number };

/** `x`, `y`: the world point in the middle of the screen. */
export type Viewport = { readonly x: number; readonly y: number; readonly zoom: number };

/** What buttons cover at the edges of the screen. */
export type Insets = { readonly top: number; readonly bottom: number };

const MAX_ZOOM = 3;
const MARGIN = 24;

/** The whole map in the middle, but never larger than at zoom 1.5. */
export function fit(bounds: Box, screen: Size, { top, bottom }: Insets = { top: 0, bottom: 0 }): Viewport {
  const x = (bounds.left + bounds.right) / 2;
  const y = (bounds.top + bounds.bottom) / 2;
  const zoom = Math.min(1.5, fitZoom(bounds, { ...screen, height: screen.height - top - bottom }));
  return { x, y: y - (top - bottom) / 2 / zoom, zoom };
}

export function toWorld(view: Viewport, screen: Size, point: Point): Point {
  return {
    x: view.x + (point.x - screen.width / 2) / view.zoom,
    y: view.y + (point.y - screen.height / 2) / view.zoom,
  };
}

/** Moves the map by `dx`, `dy` on the screen, as if a finger drags it. */
export function pan(view: Viewport, dx: number, dy: number): Viewport {
  return { ...view, x: view.x - dx / view.zoom, y: view.y - dy / view.zoom };
}

/** Zooms so that the world point under `point` stays there. */
export function zoomAt(view: Viewport, screen: Size, bounds: Box, point: Point, factor: number): Viewport {
  // On a small screen, the whole map has to fit
  const min = Math.min(1, fitZoom(bounds, screen));
  const zoom = Math.min(MAX_ZOOM, Math.max(min, view.zoom * factor));
  const fixed = toWorld(view, screen, point);
  return {
    x: fixed.x - (point.x - screen.width / 2) / zoom,
    y: fixed.y - (point.y - screen.height / 2) / zoom,
    zoom,
  };
}

/** Keeps the middle of the screen on the map, so that it cannot get lost. */
export function clamp(view: Viewport, bounds: Box): Viewport {
  return {
    x: Math.min(bounds.right, Math.max(bounds.left, view.x)),
    y: Math.min(bounds.bottom, Math.max(bounds.top, view.y)),
    zoom: view.zoom,
  };
}

function fitZoom(bounds: Box, screen: Size): number {
  const width = Math.max(1, screen.width - 2 * MARGIN) / (bounds.right - bounds.left);
  const height = Math.max(1, screen.height - 2 * MARGIN) / (bounds.bottom - bounds.top);
  return Math.min(width, height);
}
