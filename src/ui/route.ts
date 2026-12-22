// Which screen is open stands in the address: "#story=<id>" or nothing for the title. So the back button of
// browser and phone works, and a reload stays where the player was.
export const storyHash = (id: string): string => `#${new URLSearchParams({ story: id })}`;

export const storyFrom = (hash: string): string | null => new URLSearchParams(hash.slice(1)).get("story");
