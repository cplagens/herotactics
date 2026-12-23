// The map of a story: the player looks around and picks a hex.
import type Phaser from "phaser";
import type { Hex } from "../core/hex.ts";
import type { Field } from "../core/map.ts";
import { HexScene, type HexSceneOptions } from "./HexScene.ts";

export type MapSceneOptions = HexSceneOptions & {
  /** Null: the player tapped beside the map. */
  readonly onPick: (field: Field | null) => void;
};

export class MapScene extends HexScene {
  private readonly onPick: MapSceneOptions["onPick"];
  private picked: Hex | null = null;

  constructor(options: MapSceneOptions) {
    super("map", options);
    this.onPick = options.onPick;
  }

  protected override tapped(field: Field | null): void {
    this.picked = field?.hex ?? null;
    this.drawMarks();
    this.onPick(field);
  }

  protected override cursor(): Hex | null {
    return this.picked;
  }

  protected override aimed(field: Field | null): void {
    this.tapped(field);
  }

  protected override paintMarks(marks: Phaser.GameObjects.Graphics): void {
    if (this.picked) this.outline(marks, this.picked);
  }
}
