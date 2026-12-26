// The models of a story, if it has any: loaded together with the code that draws them. Belongs to the entry point.
import type { StoryPack } from "./story/types.ts";
import type { BattleViewOptions } from "./view/game.ts";
import type { BattleView3d } from "./view3d/open.ts";

export type Models = {
  readonly show: (options: BattleViewOptions) => BattleView3d;
  /** `whole`: from head to foot instead of the face. */
  readonly picture: (unit: string, faction: string, whole?: boolean) => HTMLCanvasElement | null;
};

const loaded = new Map<string, Promise<Models>>();

/** `path`: folder of the story below stories/. */
export function loadModels(story: StoryPack, path: string): Promise<Models | null> {
  const { models } = story.look;
  if (!models) return Promise.resolve(null);
  const known = loaded.get(path);
  if (known) return known;
  const load = async (): Promise<Models> => {
    const [code, bytes] = await Promise.all([
      import("./view3d/open.ts"),
      fetch(`./stories/${path}/look/${models.kit}`).then((response) => {
        if (!response.ok) throw new Error(`${models.kit}: ${response.status}`);
        return response.arrayBuffer();
      }),
    ]);
    const { theme } = story.look;
    const kit = code.readKit(bytes);
    const picture = code.painter(kit, models);
    const chasms = new Set(story.terrain.filter(({ chasm }) => chasm).map(({ id }) => id));
    const flows = new Map(story.terrain.flatMap(({ id, flows }) => (flows ? [[id, flows.to]] : [])));
    return {
      show: (options) => code.showBattle3d({ ...options, kit, models, chasms, flows }),
      picture: (unit, faction, whole = false) =>
        picture(unit, theme.factions[faction]?.colour ?? theme.colours.muted, whole),
    };
  };
  const loading = load();
  loaded.set(path, loading);
  // Another try after the network is back
  loading.catch(() => loaded.delete(path));
  return loading;
}
