// Which screen is open stands in the address: "#story=<id>", with "&battle=<id>" for one of its battles or "&practice="
// for the list of practice battles, "&puzzles=" for that of the puzzles, "&world=<id>" for a world map, "&save=<id>" for a game on one, "&saves=" for the
// list of them, "&ladder=<id>" for the army of one of its ladders and "&fight=<id>" for the next battle there, "&free=<id>" for a
// battle outside of it, "&daily=<id>" for the battle of the day, "&onslaught=<id>" for the waves, "&challenge=<id>&code=<text>" for a battle passed on by a friend, or nothing for the title. So the back button of browser
// and phone works, and a reload stays where the player was.
export const storyHash = (id: string): string => `#${new URLSearchParams({ story: id })}`;

export const storyFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("story");

export const battleHash = (story: string, battle: string): string =>
  `#${new URLSearchParams({ story, battle })}`;

export const battleFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("battle");

export const practiceHash = (story: string): string => `#${new URLSearchParams({ story, practice: "" })}`;

export const isPractice = (hash: string): boolean => new URLSearchParams(hash.slice(1)).has("practice");

export const puzzlesHash = (story: string): string => `#${new URLSearchParams({ story, puzzles: "" })}`;

export const isPuzzles = (hash: string): boolean => new URLSearchParams(hash.slice(1)).has("puzzles");

export const worldHash = (story: string, world: string): string =>
  `#${new URLSearchParams({ story, world })}`;

export const worldFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("world");

export const saveHash = (story: string, save: string): string => `#${new URLSearchParams({ story, save })}`;

export const saveFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("save");

export const savesHash = (story: string): string => `#${new URLSearchParams({ story, saves: "" })}`;

export const isSaves = (hash: string): boolean => new URLSearchParams(hash.slice(1)).has("saves");

export const ladderHash = (story: string, ladder: string): string =>
  `#${new URLSearchParams({ story, ladder })}`;

export const ladderFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("ladder");

export const fightHash = (story: string, fight: string): string =>
  `#${new URLSearchParams({ story, fight })}`;

export const fightFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("fight");

export const freeHash = (story: string, free: string): string => `#${new URLSearchParams({ story, free })}`;

export const freeFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("free");

export const dailyHash = (story: string, daily: string): string =>
  `#${new URLSearchParams({ story, daily })}`;

export const dailyFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("daily");

export const onslaughtHash = (story: string, onslaught: string): string =>
  `#${new URLSearchParams({ story, onslaught })}`;

export const onslaughtFrom = (hash: string): string | null =>
  new URLSearchParams(hash.slice(1)).get("onslaught");

export const challengeHash = (story: string, challenge: string, code: string): string =>
  `#${new URLSearchParams({ story, challenge, code })}`;

export const challengeFrom = (hash: string): string | null =>
  new URLSearchParams(hash.slice(1)).get("challenge");

export const codeFrom = (hash: string): string => new URLSearchParams(hash.slice(1)).get("code") ?? "";
