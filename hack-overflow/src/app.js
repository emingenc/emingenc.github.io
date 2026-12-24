import { analytics as pageAnalytics } from './analytics.js';
import { ringAtHome, useKeys } from './game/flow/board-state.js';
import { createGame } from './game/game.js';
import { openSave, solvedKeys } from './game/record.js';
import { createEffects } from './view/effects.js';
import { bindInput } from './view/input.js';
import { createScene } from './view/scene.js';
import { createShell } from './view/shell.js';
import { createSound } from './view/sound.js';
import { createStage } from './view/stage.js';
const LONGEST_STEP = 0.05;
const OPENING_WAIT = 1.6;
const MIXES = 1e9;
const MILLISECONDS = 1000;
const CALM_QUERY = '(prefers-reduced-motion: reduce)';
const TURNS = { left: [-1, 0], up: [0, -1], right: [1, 0], down: [0, 1] };
const OPENED = {
lock: (id) => ['lock_open', { lock: id }],
echo: (id) => ['echo_open', { echo: id }],
};
const TRACKED = {
'room-enter': ({ room }) => ['room_enter', { room }],
'room-clear': ({ room, cuts, losses }) => ['room_clear', { room, cuts, losses }],
loss: ({ room, layer }) => ['room_loss', { room, layer }],
'lock-open': ({ kind, id }) => OPENED[kind]?.(id),
'lock-cleared': ({ kind, id, stars, clears }) => (
kind === 'echo' ? ['echo_cleared', { echo: id, stars }] : ['lock_cleared', { lock: id, stars, look_no: clears }]
),
'map-open': () => ['map_open', {}],
ending: ({ losses }) => ['game_end', { losses }],
};
const REACTIONS = {
sound: (app, { on }) => {
app.kit.sound.setMuted(!on);
app.locks.screen?.setMuted(!on);
},
'lock-open': openLock,
'rooms-opened': (app, { rooms }) => openZones(app, rooms),
'room-enter': (app, { room }) => openZones(app, [room]),
};
const KEYS = {
confirm: (app) => app.game.confirm(),
map: goBack,
sound: toggleSound,
power: ({ game }) => game.pressPower(),
};
function goBack({ game, locks }) {
if (locks.screen?.isOpen()) locks.screen.leave();
else game.toBoard();
}
function toggleSound({ game }) {
game.setSound(!game.state.record.sound);
}
function movesScene(app) {
const waited = app.wait > 0;
app.wait = 0;
return Boolean(app.kit.stage.world?.skip()) || waited;
}
function pressKey(app, name) {
app.kit.sound.wake();
if (movesScene(app)) return true;
if (!Object.hasOwn(TURNS, name)) {
KEYS[name](app);
return true;
}
if (app.locks.screen?.isOpen() || app.game.state.ending) return false;
app.pointer = null;
app.game.turn(TURNS[name]);
app.page.canvas.focus();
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
if (movesScene(app)) return;
app.game.press(app.scene.pointAt(pixel, app.game.state));
app.pointer = null;
app.game.aim(null);
},
key: (name) => pressKey(app, name),
keys: (on) => useKeys(app.game.state.board, on),
};
}
function shellCalls(app) {
const thenCanvas = (act) => () => {
app.kit.sound.wake();
movesScene(app);
act(app);
app.page.canvas.focus();
};
return {
map: thenCanvas(goBack), sound: thenCanvas(toggleSound), power: thenCanvas(KEYS.power), keep: () => app.game.toBoard(),
skill: thenCanvas(({ game }) => game.openSkill()), echo: thenCanvas(({ game }) => game.openEcho()),
};
}
function save(app) {
if (app.write()) app.game.refresh();
}
function lockCalls(app, screen) {
const { game, analytics } = app;
const andSave = (act) => (work) => {
const kept = act(work);
save(app);
return kept;
};
return {
keep: andSave(game.keepWork),
solved: andSave(game.lockSolved),
left: (goal) => {
screen.close();
game.lockLeft(goal);
},
sound: game.setSound,
track: (name, fields) => analytics.track(name, fields),
};
}
async function openLock(app, { kind, id }) {
const { record, newcomer } = app.game.state;
const screen = await app.locks.load();
if (app.stopped) return;
if (!screen) {
app.game.lockFailed();
return;
}
screen.open({ kind, id, record, isFirst: newcomer, isMuted: !record.sound }, lockCalls(app, screen));
}
function createKeeper(load, boot) {
let loading = null;
const keeper = { screen: null, load: () => (loading ??= Promise.resolve().then(load).then(boot).then(keep).catch(fail)), forget };
function keep(screen) {
keeper.screen = screen;
return screen;
}
function fail(error) {
console.error('A part of the game did not load.', error);
forget();
return null;
}
function forget() {
loading = null;
keeper.screen = null;
}
return keeper;
}
async function openZones(app, rooms) {
const play = await app.twists.load();
await play?.openZones(rooms);
}
async function showWorld(app) {
const world = await app.worlds.load();
if (app.stopped) world?.stop();
else if (world) {
app.kit.stage.world = world;
if (app.wait > 0) world.open(app.wait);
}
app.wait = 0;
}
function loseWorld(app) {
if (app.stopped) return;
app.kit.stage.world = null;
app.worlds.forget();
app.page.win.requestAnimationFrame(() => showWorld(app));
}
function gameSeconds(app, real) {
const { stage } = app.kit;
if (!stage.world) app.wait = Math.max(0, app.wait - real);
const { veil, holds } = stage.world?.step(real, app.game.state) ?? { veil: app.wait ? 0 : 1, holds: app.wait > 0 };
stage.veil = veil;
return holds ? 0 : real;
}
function hear(app, event) {
app.scene.hear(event, app.game.state);
app.shell.hear(event, app.game.state);
app.kit.stage.world?.hear(event, app.game.state);
REACTIONS[event.type]?.(app, event);
const tracked = TRACKED[event.type]?.(event);
if (tracked) app.analytics.track(...tracked);
}
function stepFrame(app, now) {
const { game, scene, shell } = app;
const real = Math.max(0, Math.min(LONGEST_STEP, (now - (app.last ?? now)) / MILLISECONDS));
app.last = now;
if (app.pointer) game.aim(scene.pointAt(app.pointer, game.state));
const seconds = gameSeconds(app, real);
const simulated = scene.step(seconds, game.state);
game.update(simulated);
const events = game.takeEvents();
if (events.some((event) => event.type === 'record')) save(app);
for (const event of events) hear(app, event);
scene.animate(seconds ? simulated : real, game.state);
scene.stepWords(real);
ringAtHome(game.state);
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
function mount(app) {
const { win, canvas } = app.page;
const { fit } = app.kit.stage;
win.addEventListener('resize', fit);
app.removers.push(() => win.removeEventListener('resize', fit));
app.scene = createScene(app.kit);
app.shell = createShell(app.page, shellCalls(app));
app.removers.push(bindInput({ canvas, win }, inputHandlers(app)));
}
async function begin(app) {
showWorld(app);
await runLoop(app);
app.locks.load();
const { open, solved } = app.game.state.board;
openZones(app, open.filter((id) => !solved.includes(id)));
startAnalytics(app);
}
function stop(app) {
app.stopped = true;
app.page.win.cancelAnimationFrame(app.request);
for (const remove of app.removers.splice(0)) remove();
app.locks.screen?.close();
app.worlds.screen?.stop();
}
function storageOf(win) {
try {
return win.localStorage;
} catch {
return null;
}
}
function createKit({ canvas, win, root }, record) {
const calm = win.matchMedia(CALM_QUERY).matches;
const sound = createSound(win);
sound.setMuted(!record.sound);
return { stage: createStage(canvas, win), effects: createEffects(calm), sound, calm, win, root };
}
function createApp(page, options) {
const { storage = storageOf(page.win), analytics = pageAnalytics } = options;
const { loadLock = () => import('./lock/boot.js'), loadWorld = () => import('./world/index.js') } = options;
const { loadTwists = () => import('./twists/index.js') } = options;
const { record, isReturning, write } = openSave(storage, Math.ceil(Math.random() * MIXES));
const opened = { returning: isReturning, locks_cleared: solvedKeys(record).length };
const kit = createKit(page, record);
const { root, calm, sound, win } = kit;
const locks = createKeeper(loadLock, (lazy) => lazy.bootLock({ root, calm, sound, win }));
const worlds = createKeeper(loadWorld, (lazy) => lazy.createWorld({ win, calm, canvas: page.canvas, lost: () => loseWorld(app) }));
const twists = createKeeper(loadTwists, (lazy) => lazy.bootTwists());
const game = createGame({ record, calm });
const { newcomer, mode } = game.state;
const wait = newcomer && mode === 'room' && !calm && win.WebGL2RenderingContext ? OPENING_WAIT : 0;
const loop = { pointer: null, last: null, request: null, wait, removers: [], stopped: false, scene: null, shell: null };
const app = { page, kit, game, write, analytics, opened, locks, worlds, twists, ...loop };
return app;
}
export function startApp(page, options = {}) {
const app = createApp(page, options);
mount(app);
return {
game: app.game,
stop: () => stop(app),
ready: begin(app),
pixelOf: (point) => app.kit.stage.pixelOf(app.game.state.inputFrame, point),
};
}
