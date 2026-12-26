// A game on the world map on the screen: connects session, map and panel, and keeps what the player has chosen but
// not done yet. Belongs to the entry point, like battle.ts.
import { unitLooks, unitPictures } from "./battleLooks.ts";
import { type Command, isWorldEvent } from "./core/commands.ts";
import { type Hex, sameHex } from "./core/hex.ts";
import type { WorldEvent } from "./core/world/commands.ts";
import { findOf } from "./core/world/finds.ts";
import { isHostile } from "./core/world/move.ts";
import type { Hero, HeroId, WorldState } from "./core/world/state.ts";
import { flat } from "./flat.ts";
import { movedByHand } from "./handHint.ts";
import { t } from "./i18n/i18n.ts";
import { createKeeper, type Game } from "./keeper.ts";
import { chosenSpeed } from "./platform/settings.ts";
import { localSession } from "./session/local.ts";
import type { SessionUpdate, SessionView } from "./session/session.ts";
import { workerAi } from "./session/workerAi.ts";
import type { StoryPack } from "./story/types.ts";
import { unitLetters, unitName } from "./ui/battle/names.ts";
import { el } from "./ui/el.ts";
import { isSoon } from "./ui/world/calendar.ts";
import { endingFor } from "./ui/world/endScreen.ts";
import { isAsked } from "./ui/world/rivalsScreen.ts";
import { worldEventText } from "./ui/world/worldEventText.ts";
import { factionName } from "./ui/world/worldInfo.ts";
import { worldScreen } from "./ui/world/worldScreen.ts";
import type { WorldView } from "./view/game.ts";
import { type WorldBattle, worldBattle } from "./worldBattle.ts";
import { type Reading, readChoice } from "./worldChoice.ts";
import { worldClock } from "./worldClock.ts";
import { isShared, worldHandover } from "./worldHandover.ts";
import { worldPages } from "./worldPages.ts";
import { coastOf, goalsOf, groundOf, withWalker } from "./worldPicture.ts";
import { worldQuick } from "./worldQuick.ts";

type Walked = Extract<WorldEvent, { readonly type: "heroMoved" }>;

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
  const id = game.state.world?.id ?? "";
  let complained = false;
  const saveFailed = (error: unknown) => {
    console.warn(error);
    if (!complained) screen.tell(t("saves.failed"));
    complained = true;
  };
  const keeper = createKeeper(story, game, session.view().viewer, onRunning, saveFailed);
  const looks = unitLooks(story, unitLetters(story));
  let map: WorldView | null = null;

  // What the player sees. The session can be ahead of it while a hero walks.
  let shown = session.view();
  /** Whose map this is. Changes when several people share the device. */
  const viewer = () => shown.viewer;
  let ground = groundOf(story, looks, worldNow(), viewer(), null);
  /** The hex asked about. Stays when the day ends on the way there. */
  let chosen: Hex | null = null;
  let carried = false;
  /** The hero was tapped just now: a second tap opens what there is to do. */
  let greeted = false;
  const waiting: SessionUpdate[] = [];
  let playing = false;
  /** Takes the place of the map while it lasts. */
  let battle: WorldBattle | null = null;

  function worldNow(): WorldState {
    const { world } = shown.state;
    if (!world) throw new Error("The session has no world");
    return world;
  }
  const ownHeroes = (): Hero[] => worldNow().heroes.filter((hero) => hero.faction === viewer());
  /** The one the player commands right now. Whoever is not there any more gives way to the first. */
  let led: HeroId | null = null;
  const heroNow = (): Hero | null => {
    const own = ownHeroes();
    return own.find((hero) => hero.id === led) ?? own[0] ?? null;
  };
  const lead = ({ id }: Hero) => {
    led = id;
    chosen = null;
  };

  const read = (): Reading => {
    const coast = coastShown() ? coastOf(story, worldNow(), viewer()) : null;
    return readChoice(story, shown, { ...ground, coast }, playing, heroNow(), chosen, carried);
  };

  /** What the player wants to see of the calendar. By itself it shows when a change is near. */
  let coastWanted: boolean | null = null;
  const coastShown = () => coastWanted ?? isSoon(story, worldNow());

  /** Whether the player can do something now. */
  const mayAct = () => !playing && shown.active === shown.viewer && !shown.standIn;

  const draw = () => {
    const { info, picture, go } = read();
    const act = mayAct();
    screen.show({
      world: worldNow(),
      viewer: viewer(),
      calendar: coastShown(),
      info,
      can: {
        go: go ? goKind(go) : act && findNow() ? "look" : null,
        undo: act && shown.canUndo,
        act,
        city: cityState(),
        hero: heroState(),
        nextHero: ownHeroes().length > 1,
      },
    });
    map?.show(picture);
    if (playing) return;
    pages.draw();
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
    return goal && today && isHostile(worldNow(), goal, viewer()) ? "attack" : "walk";
  };

  const cityState = () => {
    if (!pages.home()) return null;
    return shown.legal.some(({ type }) => type === "build" || type === "recruit") ? "useful" : "open";
  };

  const heroState = () => {
    const hero = heroNow();
    if (!hero) return null;
    return shown.legal.some((legal) => legal.type === "learn" && legal.hero === hero.id) ? "choice" : "open";
  };

  const send = (command: Command) => void session.send(command).catch(onError);

  const sendByHand = (command: Command) => {
    movedByHand();
    send(command);
  };

  /** One update after another: a hero first walks, then the map shows what they have found. */
  const play = async () => {
    if (playing) return;
    playing = true;
    for (let update = waiting.shift(); update; update = waiting.shift()) {
      passing.keep(update);
      if (battle && update.view.state.battle) {
        battle.tell(update);
        continue;
      }
      if (battle) {
        await battle.left;
        endBattle();
      }
      if (quick.runs() && update.view.state.battle) {
        await quick.ended(update.view);
        continue;
      }
      if (update.view.viewer !== viewer()) await handOver(update.view);
      const speed = chosenSpeed();
      draw();
      for (const event of update.events) {
        if (!isWorldEvent(event)) continue;
        if (event.type === "heroMoved") await walk(event, update.view, speed);
        const text = worldEventText(story, event, viewer());
        if (text) screen.tell(text);
      }
      shown = update.view;
      ground = groundOf(story, looks, worldNow(), viewer(), ground);
      if (!update.view.state.battle) passing.read(viewer());
      for (const event of update.events) {
        if (event.type === "heroHired" && event.faction === viewer()) led = event.hero;
      }
      const hero = heroNow();
      if (hero && chosen && sameHex(hero.hex, chosen)) chosen = null;
      if (update.events.some(({ type }) => type === "heroMoved") && findNow() && !shown.standIn)
        pages.open("find");
      if (update.events.some(({ type }) => type === "factionFell") && endingFor(worldNow(), viewer())) {
        pages.open("end");
      }
      if (morning(update) && isAsked(worldNow(), viewer())) pages.open("rivals");
      if (update.view.state.battle) {
        if (await quick.ask(update.view)) startBattle(update.view);
      } else map ??= openMap();
      const mine = update.events.some((event) => isWorldEvent(event) && event.faction === viewer());
      if (hero && mine) map?.focus(hero.hex);
    }
    playing = false;
    if (!battle) draw();
  };

  /** The time of whoever has the device was up. */
  let late = false;
  /** The map changes behind the screen that hides it. */
  const handOver = async (view: SessionView) => {
    const ready = passing.to(view, late ? t("clock.up") : null);
    late = false;
    chosen = null;
    led = null;
    coastWanted = null;
    greeted = false;
    sighted.clear();
    pages.forget();
    screen.forget();
    shown = view;
    ground = groundOf(story, looks, worldNow(), viewer(), null);
    draw();
    const home = heroNow()?.hex ?? pages.home()?.hex;
    if (home) map?.focus(home);
    await ready;
    passing.read(viewer());
    if (isAsked(worldNow(), viewer())) pages.open("rivals");
  };

  const morning = ({ events }: SessionUpdate) =>
    events.some((event) => event.type === "dayStarted" && event.faction === viewer());

  /** Rivals who were announced since the morning. */
  const sighted = new Set<HeroId>();
  const walk = async (event: Walked, after: SessionView, speed: number) => {
    const { hero, path } = event;
    const [start] = path;
    if (event.faction !== viewer() && start && after.state.world) {
      const staged = withWalker(worldNow(), after.state.world, hero, start);
      const { pieces } = groundOf(story, looks, staged, viewer(), ground);
      map?.show({ ...read().picture, pieces });
      map?.focus(start);
      const unit = staged.heroes.find(({ id }) => id === hero)?.unit;
      if (unit && !sighted.has(hero)) {
        screen.tell(
          t("worldEvent.sighted", {
            hero: unitName(story, unit),
            faction: factionName(story, event.faction),
          }),
        );
      }
      sighted.add(hero);
    } else sighted.clear();
    await map?.walk(hero, path, speed);
  };

  // The map goes away for a battle: a phone should not have to carry both
  let lastFight: Hex | null = null;
  const startBattle = (begun: SessionView) => {
    lastFight = begun.state.world?.clash?.hex ?? null;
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
    flat().showWorld({
      parent: screen.mapArea,
      theme: story.look.theme,
      picture: read().picture,
      start: heroNow()?.hex ?? pages.home()?.hex ?? lastFight ?? { q: 0, r: 0 },
      onTap: pick,
      onAim: aim,
      calm: () => chosenSpeed() === 0,
      onGrab(touches) {
        if (!mayAct()) return null;
        const hero = ownHeroes().find(({ hex }) => touches(hex));
        if (hero && hero.id !== heroNow()?.id) lead(hero);
        return hero?.hex ?? null;
      },
      onCarry(hex) {
        carried = true;
        chosen = hex;
        draw();
      },
      onDrop(hex) {
        carried = false;
        const hero = heroNow();
        // Carried back to where they stand: they stay
        chosen = hex && hero && sameHex(hex, hero.hex) ? null : hex;
        const { go } = read();
        if (go) sendByHand(go);
        else draw();
      },
    });

  /** While a hero walks, any input only lets them arrive. */
  const hurried = () => {
    if (playing) map?.hurry();
    return playing;
  };

  const pick = (hex: Hex | null) => {
    if (hurried()) return;
    const { go } = read();
    if (hex && chosen && sameHex(hex, chosen) && go) return sendByHand(go);
    const other = hex && ownHeroes().find((one) => sameHex(one.hex, hex));
    if (other && other.id !== heroNow()?.id) {
      lead(other);
      greeted = true;
      return draw();
    }
    const hero = heroNow();
    const onHero = hex !== null && hero !== null && sameHex(hex, hero.hex);
    const again = onHero && greeted;
    greeted = onHero && !again;
    chosen = onHero ? null : hex;
    if (again) visit(hero.hex);
    draw();
  };

  /** By key the hexes are passed one by one: that asks about each, but neither goes there nor takes another hero. */
  const aim = (hex: Hex | null) => {
    if (hurried()) return;
    const hero = heroNow();
    greeted = hex !== null && hero !== null && sameHex(hex, hero.hex);
    chosen = greeted ? null : hex;
    draw();
  };

  /** What there is to do where the hero stands: a find, their own city, or else the hero. */
  const visit = (hex: Hex) => {
    if (findNow()) return pages.open("find");
    if (worldNow().cities.some((city) => city.faction === viewer() && sameHex(city.hex, hex))) {
      return pages.openCity(hex);
    }
    pages.open("hero");
  };

  const picture = unitPictures(story, looks);
  const passing = worldHandover(story, (text) => screen.tell(text));
  const quick = worldQuick(story, session, ai, picture, onError);
  const pages = worldPages(
    story,
    picture,
    { viewer, world: worldNow, hero: heroNow, attitudes: () => shown.attitudes },
    (chosen) => {
      if (!playing) send(chosen);
    },
  );

  const screen = worldScreen(story, id, picture, {
    onGo() {
      if (hurried()) return;
      const { go } = read();
      if (go) return send(go);
      pages.open("find");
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
      if (hurried() || !pages.home()) return;
      // The one the player asks about, or the one the hero is in
      pages.openCity(chosen, heroNow()?.hex);
      draw();
    },
    onHero() {
      if (hurried() || !heroNow()) return;
      pages.open("hero");
      draw();
    },
    onNextHero() {
      if (hurried()) return;
      const own = ownHeroes();
      const next = own[(own.findIndex(({ id }) => id === heroNow()?.id) + 1) % own.length];
      if (!next) return;
      lead(next);
      map?.focus(next.hex);
      draw();
    },
    onRivals() {
      if (hurried()) return;
      pages.open("rivals");
      draw();
    },
    onCalendar() {
      coastWanted = !coastShown();
      draw();
    },
    onClock: () => clock.change(),
    onSave() {
      keeper.keep().then(() => screen.tell(t("world.saved")), saveFailed);
    },
    onEndDay() {
      if (!hurried() && mayAct()) send({ type: "endDay" });
    },
    onTurn: (by) => map?.turn(by),
  });

  // Stands still in battles, while others play, while figures walk and until the next person is ready
  const clock = worldClock(
    () => (mayAct() && !battle && !passing.element.open ? `${worldNow().day} ${viewer()}` : null),
    ({ limit, left, urgent }) => {
      const short = limit === "0" ? t("clock.off") : t("clock.short", { minutes: limit });
      screen.clock(left, urgent, t("clock.limit", { limit: short }));
    },
    () => screen.tell(t("clock.soon")),
    async () => {
      if (!(await session.finishTurn())) return false;
      pages.forget();
      chosen = null;
      carried = false;
      late = isShared(game.state);
      screen.tell(t("clock.up"));
      return true;
    },
    onError,
  );

  screen.element.append(...pages.elements, quick.element, passing.element);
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
        if (endingFor(worldNow(), viewer())) pages.open("end");
        // The first one should also be the only one to see their map
        else if (isShared(game.state)) void passing.to(shown);
        draw();
      }
      session.start();
      clock.start();
      return () => {
        clock.close();
        session.close();
        ai.close();
        battle?.close();
        quick.close();
        passing.close();
        map?.close();
      };
    },
  };
}
