import { analytics as pageAnalytics } from './analytics.js';
import { ROOMS } from './core/levels.js';
import { createGame } from './game/game.js';
import { RECORD_KEY, loadRecord, saveRecord, solvedKeys } from './game/record.js';
import { createEffects } from './view/effects.js';
import { bindInput } from './view/input.js';
import { createScene } from './view/scene.js';
import { createShell } from './view/shell.js';
import { createSound } from './view/sound.js';
import { createSprites, loadSprites as loadCast } from './view/sprites.js';
import { createStage } from './view/stage.js';

const LONGEST_STEP = 0.05;
const MILLISECONDS = 1000;
const CALM_QUERY = '(prefers-reduced-motion: reduce)';
const TURNS = { left: -1, up: -1, right: 1, down: 1 };
const NO_FRAMES = { px: 1, frames: {} };

const TRACKED = {
  'room-enter': ({ room }) => ['room_enter', { room }],
  'room-clear': ({ room, cuts, losses }) => ['room_clear', { room, cuts, losses }],
  loss: ({ room, layer }) => ['room_loss', { room, layer }],
  'lock-open': ({ key }) => ['lock_open', { lock: key }],
  'lock-cleared': ({ key, attempts }) => ['lock_cleared', { lock: key, attempts }],
  'map-open': () => ['map_open', {}],
  ending: ({ losses }) => ['game_end', { losses }],
};

const REACTIONS = {
  sound: (app, { on }) => {
    app.kit.sound.setMuted(!on);
    app.locks.screen?.setMuted(!on);
  },
  'lock-open': openLock,
};

const KEYS = {
  confirm: (app) => app.game.confirm(),
  map: goBack,
  sound: toggleSound,
};

function goBack({ game, locks }) {
  if (locks.screen?.isOpen()) locks.screen.leave();
  else game.toBoard();
}

function toggleSound({ game }) {
  game.setSound(!game.state.record.sound);
}

function pressKey(app, name) {
  app.kit.sound.wake();
  if (!Object.hasOwn(TURNS, name)) {
    KEYS[name](app);
    return true;
  }
  if (app.locks.screen?.isOpen()) return false;
  app.pointer = null;
  app.game.turn(TURNS[name]);
  return true;
}

function inputHandlers(app) {
  return {
    aim(pixel) {
      app.pointer = pixel;
      if (!pixel) app.game.aim(null);
    },
    fire(pixel) {
      app.kit.sound.wake();
      app.game.press(app.scene.pointAt(pixel, app.game.state));
    },
    key: (name) => pressKey(app, name),
  };
}

function shellCalls(app) {
  const thenCanvas = (act) => () => {
    app.kit.sound.wake();
    act(app);
    app.page.canvas.focus();
  };
  return { map: thenCanvas(goBack), sound: thenCanvas(toggleSound), keep: () => app.game.toBoard() };
}

function lockCalls(app, screen, key) {
  return {
    accepted: app.game.lockAccepted,
    tried: app.game.lockTried,
    left: (result) => {
      screen.close();
      app.game.lockLeft(result);
    },
    attempt: ({ result, attemptNo }) => app.analytics.track('breach_attempt', { lock: key, result, attempt_no: attemptNo }),
    sound: app.game.setSound,
  };
}

async function openLock(app) {
  const { lock, record } = app.game.state;
  const screen = await app.locks.load();
  if (app.stopped) return;
  if (!screen) {
    app.game.lockFailed();
    return;
  }
  screen.open({ ...lock, muted: !record.sound }, lockCalls(app, screen, lock.key));
}

function createLockKeeper(load, host) {
  let loading = null;
  const keeper = { screen: null, load: () => (loading ??= Promise.resolve().then(load).then(boot).catch(fail)) };
  function boot(lazy) {
    keeper.screen = lazy.bootLock(host);
    return keeper.screen;
  }
  function fail(error) {
    console.error('The lock screen did not load.', error);
    loading = null;
    return null;
  }
  return keeper;
}

function hear(app, event) {
  app.scene.hear(event, app.game.state);
  app.shell.hear(event, app.game.state);
  REACTIONS[event.type]?.(app, event);
  const tracked = TRACKED[event.type]?.(event);
  if (tracked) app.analytics.track(...tracked);
}

function stepFrame(app, now) {
  const { game, scene, shell } = app;
  const real = Math.min(LONGEST_STEP, (now - (app.last ?? now)) / MILLISECONDS);
  app.last = now;
  if (app.pointer) game.aim(scene.pointAt(app.pointer, game.state));
  game.update(scene.step(real, game.state));
  const events = game.takeEvents();
  if (events.some((event) => event.type === 'record')) saveRecord(app.storage, game.state.record);
  for (const event of events) hear(app, event);
  shell.sync(game.state);
  scene.draw(game.state);
}

function runLoop(app) {
  const { win } = app.page;
  return new Promise((resolve) => {
    const loop = (now) => {
      stepFrame(app, now);
      app.request = win.requestAnimationFrame(loop);
      resolve();
    };
    app.request = win.requestAnimationFrame(loop);
  });
}

function startAnalytics({ analytics, opened }) {
  analytics.whenIdle(async () => {
    if (!analytics.wanted()) return;
    analytics.start(opened, await import('./analytics-client.js'));
  });
}

async function castOf(app, loadSprites) {
  try {
    return await loadSprites();
  } catch (error) {
    console.error('The cast picture did not load.', error);
    return createSprites(null, NO_FRAMES, app.page.doc);
  }
}

function mount(app, sprites) {
  const { win, canvas } = app.page;
  app.scene = createScene({ ...app.kit, sprites });
  app.shell = createShell(app.page, shellCalls(app));
  app.removers.push(bindInput({ canvas, win }, inputHandlers(app)));
}

async function begin(app, loadSprites) {
  const sprites = await castOf(app, loadSprites);
  if (app.stopped) return;
  mount(app, sprites);
  await runLoop(app);
  app.locks.load();
  startAnalytics(app);
}

function stop(app) {
  app.stopped = true;
  app.page.win.cancelAnimationFrame(app.request);
  for (const remove of app.removers.splice(0)) remove();
  app.locks.screen?.close();
}

function storageOf(win) {
  try {
    return win.localStorage;
  } catch {
    return null;
  }
}

function holdsRecord(storage) {
  try {
    return storage.getItem(RECORD_KEY) !== null;
  } catch {
    return false;
  }
}

function openSave(storage) {
  const held = holdsRecord(storage);
  const { record, imported } = loadRecord(storage, ROOMS.map((room) => room.id));
  const opened = { returning: held || imported > 0, locks_cleared: solvedKeys(record).length };
  return { record, opened };
}

function createKit({ canvas, win, root }, record) {
  const calm = win.matchMedia(CALM_QUERY).matches;
  const sound = createSound(win);
  sound.setMuted(!record.sound);
  return { stage: createStage(canvas, win), effects: createEffects(calm), sound, calm, win, root };
}

function createApp(page, options) {
  const { storage = storageOf(page.win), loadLock = () => import('./lock/boot.js'), analytics = pageAnalytics } = options;
  const { record, opened } = openSave(storage);
  const kit = createKit(page, record);
  const { root, calm, sound, win } = kit;
  const locks = createLockKeeper(loadLock, { root, calm, sound, win });
  const game = createGame({ record, calm });
  const loop = { pointer: null, last: null, request: null, removers: [], stopped: false, scene: null, shell: null };
  return { page, kit, game, storage, analytics, opened, locks, ...loop };
}

function watchSize({ page, kit, removers }) {
  const { fit } = kit.stage;
  page.win.addEventListener('resize', fit);
  removers.push(() => page.win.removeEventListener('resize', fit));
}

export function startApp(page, options = {}) {
  const app = createApp(page, options);
  const { loadSprites = () => loadCast(page.doc) } = options;
  watchSize(app);
  return {
    game: app.game,
    stop: () => stop(app),
    ready: begin(app, loadSprites),
    pixelOf: (point) => app.kit.stage.pixelOf(app.game.state.inputFrame, point),
  };
}
