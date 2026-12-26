// The drawn boards and maps (Phaser): loaded only once a screen needs them, because battles with models do without. Belongs
// to the entry point, like models.ts.
export type Flat = typeof import("./view/game.ts");

let loaded: Flat | null = null;

export async function loadFlat(): Promise<void> {
  loaded ??= await import("./view/game.ts");
}

/** Only after `loadFlat()`: screens are built without waiting. */
export function flat(): Flat {
  if (!loaded) throw new Error("The drawn boards are not loaded");
  return loaded;
}
