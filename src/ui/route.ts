// Which screen is open stands in the address: "#story=<id>", with "&battle=<id>" for one of its battles or "&practice="
// for the list of practice battles, or nothing for the title. So the back button of browser and phone works, and a reload stays where the player was.
export const storyHash = (id: string): string => `#${new URLSearchParams({ story: id })}`;

export const storyFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("story");

export const battleHash = (story: string, battle: string): string =>
  `#${new URLSearchParams({ story, battle })}`;

export const battleFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("battle");

export const practiceHash = (story: string): string => `#${new URLSearchParams({ story, practice: "" })}`;

export const isPractice = (hash: string): boolean => new URLSearchParams(hash.slice(1)).has("practice");
