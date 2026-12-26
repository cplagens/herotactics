// The music of a story, if it has any: whose piece is heard where. Belongs to the entry point, like sounds.ts.
import { createJukebox, type Jukebox, type Piece, setMusicVolume, webPlayer } from "./platform/music.ts";
import { chosenVolume, readSetting, writeSetting } from "./platform/settings.ts";
import { fileOf } from "./sounds.ts";
import type { StoryPack } from "./story/types.ts";
import type { Channel } from "./ui/channelRow.ts";

let jukebox: Jukebox | null = null;
/** What the screen asks for, also while the music is off. */
let wanted: readonly Piece[] = [];
let waiting = false;

const hasMusic = (story: StoryPack): boolean => Object.keys(story.look.music ?? {}).length > 0;

const musicOn = (): boolean => readSetting("music") !== "0";

/** Pieces of these factions, in this order. A faction without one is left out. */
export function piecesOf({ look }: StoryPack, factions: readonly string[], urlOf: (file: string) => string) {
  return factions.flatMap((faction): Piece[] => {
    const own = look.music?.[faction];
    return own ? [{ url: urlOf(own.file), loud: (own.loud ?? 100) / 100 }] : [];
  });
}

export function playMusic(story: StoryPack, factions: readonly string[]): void {
  wanted = piecesOf(story, factions, (file) => fileOf(story, file));
  soon();
}

export function stopMusic(): void {
  wanted = [];
  soon();
}

/** For the menus. Null if the story has none. */
export function musicChannel(story: StoryPack): Channel | null {
  if (!hasMusic(story)) return null;
  return {
    on: musicOn(),
    volume: chosenVolume("musicVolume"),
    turn(on) {
      writeSetting("music", on ? "1" : "0");
      soon();
    },
    setVolume(volume) {
      writeSetting("musicVolume", String(volume));
      setMusicVolume(volume / 100);
    },
  };
}

/** A screen that is drawn anew stops the music and asks for the same again: nothing of that may be heard. */
function soon(): void {
  if (waiting) return;
  waiting = true;
  queueMicrotask(() => {
    waiting = false;
    const pieces = musicOn() ? wanted : [];
    if (!jukebox && pieces.length === 0) return;
    if (!jukebox) setMusicVolume(chosenVolume("musicVolume") / 100);
    jukebox ??= createJukebox(webPlayer);
    jukebox.play(pieces);
  });
}
