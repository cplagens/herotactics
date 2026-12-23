// A game on the world map on the screen: connects session, map and panel, and keeps what the player has chosen but
// not done yet. Belongs to the entry point, like battle.ts.
import { unitLooks, unitPictures } from "./battleLooks.ts";
import { type Command, isWorldEvent } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import { findOf } from "./core/world/finds.ts";
import { heroPath } from "./core/world/move.ts";
import { type City, guardOn, type Hero, type WorldState } from "./core/world/state.ts";
import { t } from "./i18n/i18n.ts";
import { createKeeper, type Game } from "./keeper.ts";
import { readSetting } from "./platform/settings.ts";
import { localSession } from "./session/local.ts";
import type { SessionUpdate, SessionView } from "./session/session.ts";
import { workerAi } from "./session/workerAi.ts";
import type { StoryPack } from "./story/types.ts";
import { unitLetters } from "./ui/battle/names.ts";
import { el } from "./ui/el.ts";
import { isSoon } from "./ui/world/calendar.ts";
import { cityScreen } from "./ui/world/cityScreen.ts";
import { findScreen } from "./ui/world/findScreen.ts";
import { heroScreen } from "./ui/world/heroScreen.ts";
import { worldEventText } from "./ui/world/worldEventText.ts";
import type { WorldInfo } from "./ui/world/worldInfo.ts";
import { worldScreen } from "./ui/world/worldScreen.ts";
import { showWorld, type WorldPicture, type WorldView } from "./view/game.ts";
import { type WorldBattle, worldBattle } from "./worldBattle.ts";
import { coastOf, goalsOf, groundOf, reachToday, wayOf } from "./worldPicture.ts";

export type OpenWorld = {
  readonly element: HTMLElement;
  /** Call once the element is in the page. Returns the function that ends the game. */
  readonly start: () => () => void;
};

export function openWorld(
  story: StoryPack,
  game: Game,
  /** The game can be found under its address from now on. */
  onRunning: () => void,
  onError: (error: unknown) => void,
): OpenWorld {
  const ai = workerAi(story);
  const session = localSession({
    rules: story,
    state: game.state,
    ai: ai.choose,
    onError,
    onStep: (state, command) => keeper.step(state, command),
  });
  const faction = session.view().viewer;
  const id = game.state.world?.id ?? "";
  let complained = false;
  const saveFailed = (error: unknown) => {
    console.warn(error);
    if (!complained) screen.tell(t("saves.failed"));
    complained = true;
  };
  const keeper = createKeeper(story, game, faction, onRunning, saveFailed);
  const looks = unitLooks(story, unitLetters(story));
  let map: WorldView | null = null;

  // What the player sees. The session can be ahead of it while a hero walks.
  let shown = session.view();
  let ground = groundOf(story, looks, worldNow(), faction, null);
  /** The hex asked about. Stays when the day ends on the way there. */
  let chosen: Hex | null = null;
  const waiting: SessionUpdate[] = [];
  let playing = false;
  /** Takes the place of the map while it lasts. */
  let battle: WorldBattle | null = null;

  function worldNow(): WorldState {
    const { world } = shown.state;
    if (!world) throw new Error("The session has no world");
    return world;
  }
  const heroNow = (): Hero | null => worldNow().heroes.find((hero) => hero.faction === faction) ?? null;

  /** What the choice means: one answer for the map and the panel. */
  const read = (): { info: WorldInfo; picture: WorldPicture; go: Command | null } => {
    const world = worldNow();
    const hero = heroNow();
    const mine = shown.active === shown.viewer;
    const coast = coastShown() ? coastOf(story, world, faction) : null;
    const calm = { ...ground, coast, active: hero?.id ?? null, reach: [], chosen: null, way: null };
    if (playing)
      return { info: hero ? { kind: "hero", hero } : { kind: "waiting" }, picture: calm, go: null };
    const away = world.away.find((one) => one.hero.faction === faction);
    if (!hero && away) return { info: { kind: "away", away }, picture: calm, go: null };
    if (!hero || !mine) return { info: { kind: "waiting" }, picture: calm, go: null };
    const picture = { ...calm, reach: reachToday(story, world, hero) };
    if (!chosen || sameHex(chosen, hero.hex)) return { info: { kind: "hero", hero }, picture, go: null };
    const path = heroPath(story, world, hero, chosen);
    if (!path) {
      const info: WorldInfo = { kind: "hex", hex: chosen, days: null, refusal: "noWay" };
      return { info, picture: { ...picture, chosen }, go: null };
    }
    const { way, days } = wayOf(story, world, hero, path.hexes);
    const tired = (way?.today ?? 0) < 2;
    return {
      info: { kind: "hex", hex: chosen, days, refusal: tired ? "noMoves" : null },
      picture: { ...picture, chosen, way },
      go: tired ? null : { type: "moveHero", hero: hero.id, path: path.hexes },
    };
  };

  /** What the player wants to see of the calendar. By itself it shows when a change is near. */
  let coastWanted: boolean | null = null;
  const coastShown = () => coastWanted ?? isSoon(story, worldNow());

  const draw = () => {
    const { info, picture, go } = read();
    const act = !playing && shown.active === shown.viewer;
    screen.show({
      world: worldNow(),
      viewer: faction,
      calendar: coastShown(),
      info,
      can: {
        go: go ? goKind(go) : act && findNow() ? "look" : null,
        undo: act && shown.canUndo,
        act,
        city: cityState(),
        hero: heroState(),
      },
    });
    map?.show(picture);
    if (playing) return;
    city.show(worldNow(), faction, open === "city" ? homeNow() : null);
    heroPage.show(worldNow(), open === "hero" ? heroNow() : null);
    find.show(worldNow(), open === "find" ? heroNow() : null);
  };

  /** What the hero stands on, as long as the player asks about nothing else. */
  const findNow = () => {
    const hero = heroNow();
    return !chosen && hero && findOf(worldNow(), hero);
  };

  const goKind = (command: Command) => {
    const goal = command.type === "moveHero" && command.path.at(-1);
    const today = shown.legal.some(
      (legal) => legal.type === "moveHero" && goal && sameHex(legal.path.at(-1) ?? goal, goal),
    );
    return goal && today && guardOn(worldNow(), goal) ? "attack" : "walk";
  };

  const cityState = () => {
    if (!homeNow()) return null;
    return shown.legal.some(({ type }) => type === "build" || type === "recruit") ? "useful" : "open";
  };

  const heroState = () => {
    if (!heroNow()) return null;
    return shown.legal.some(({ type }) => type === "learn") ? "choice" : "open";
  };

  const send = (command: Command) => void session.send(command).catch(onError);

  /** One update after another: a hero first walks, then the map shows what they have found. */
  const play = async () => {
    if (playing) return;
    playing = true;
    for (let update = waiting.shift(); update; update = waiting.shift()) {
      if (battle && update.view.state.battle) {
        battle.tell(update);
        continue;
      }
      if (battle) endBattle();
      const speed = Number(readSetting("speed") ?? "1");
      draw();
      for (const event of update.events) {
        if (!isWorldEvent(event)) continue;
        if (event.type === "heroMoved") await map?.walk(event.hero, event.path, speed);
        const text = worldEventText(story, event);
        if (text) screen.tell(text);
      }
      shown = update.view;
      ground = groundOf(story, looks, worldNow(), faction, ground);
      const hero = heroNow();
      if (hero && chosen && sameHex(hero.hex, chosen)) chosen = null;
      if (update.events.some(({ type }) => type === "heroMoved") && findNow()) open = "find";
      if (update.view.state.battle) startBattle(update.view);
      else map ??= openMap();
      if (hero && update.events.length > 0) map?.focus(hero.hex);
    }
    playing = false;
    if (!battle) draw();
  };

  // The map goes away for a battle: a phone should not have to carry both
  const startBattle = (begun: SessionView) => {
    map?.close();
    map = null;
    chosen = null;
    battle = worldBattle(story, session, ai, begun, onError);
    element.replaceChildren(battle.element);
    battle.start();
  };
  const endBattle = () => {
    battle?.close();
    battle = null;
    element.replaceChildren(screen.element);
  };
  const openMap = () =>
    showWorld({
      parent: screen.mapArea,
      theme: story.look.theme,
      picture: read().picture,
      start: heroNow()?.hex ?? homeNow()?.hex ?? { q: 0, r: 0 },
      onTap: pick,
    });

  /** While a hero walks, any input only lets them arrive. */
  const hurried = () => {
    if (playing) map?.hurry();
    return playing;
  };

  const pick = (hex: Hex | null) => {
    if (hurried()) return;
    const { go } = read();
    if (hex && chosen && sameHex(hex, chosen) && go) return send(go);
    chosen = hex;
    draw();
  };

  const picture = unitPictures(story, looks);
  /** The page that lies over the map. */
  let open: "city" | "hero" | "find" | null = null;
  const command = (chosen: Command) => {
    if (!playing) send(chosen);
  };
  const close = () => {
    open = null;
  };
  const homeNow = (): City | null => worldNow().cities.find((city) => city.faction === faction) ?? null;
  const city = cityScreen(story, picture, command, close);
  const heroPage = heroScreen(story, picture, command, close);
  const find = findScreen(story, command, close);

  const screen = worldScreen(story, id, picture, {
    onGo() {
      if (hurried()) return;
      const { go } = read();
      if (go) return send(go);
      open = "find";
      draw();
    },
    onNext() {
      if (hurried()) return;
      const hero = heroNow();
      const places = hero ? goalsOf(story, worldNow(), hero) : [];
      const at = places.findIndex((hex) => chosen && sameHex(hex, chosen));
      chosen = places[(at + 1) % places.length] ?? null;
      if (chosen) map?.focus(chosen);
      draw();
    },
    onUndo() {
      if (hurried() || !shown.canUndo) return;
      chosen = null;
      session.undo().catch(onError);
    },
    onCity() {
      if (hurried() || !homeNow()) return;
      open = "city";
      draw();
    },
    onHero() {
      if (hurried() || !heroNow()) return;
      open = "hero";
      draw();
    },
    onCalendar() {
      coastWanted = !coastShown();
      draw();
    },
    onSave() {
      keeper.keep().then(() => screen.tell(t("world.saved")), saveFailed);
    },
    onEndDay() {
      if (!hurried() && shown.active === shown.viewer) send({ type: "endDay" });
    },
    onTurn: (by) => map?.turn(by),
  });

  screen.element.append(city.element, heroPage.element, find.element);
  const element = el("div", { class: "world-game" }, screen.element);
  return {
    element,
    start() {
      session.subscribe((update) => {
        waiting.push(update);
        play().catch(onError);
      });
      keeper.begin();
      // A save can lie in the middle of a battle
      if (shown.state.battle) startBattle(shown);
      else {
        map = openMap();
        draw();
      }
      session.start();
      return () => {
        session.close();
        ai.close();
        battle?.close();
        map?.close();
      };
    },
  };
}
