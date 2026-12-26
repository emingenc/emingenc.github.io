function makeModule({ made, recipes, root, need, part }, name) {
made[name] = {};
try {
recipes[name](made[name], need, part, new URL(name, root).href);
} catch (error) {
delete made[name];
throw error;
}
return made[name];
}
async function fetchPart({ lost, load, parts, recipes, root }, name) {
const again = lost[name] ? `?again=${Date.now()}` : '';
try {
Object.assign(recipes, (await load(new URL(parts[name], root).href + again)).default);
} catch (error) {
lost[name] = true;
throw error;
}
}
function createModules({ recipes, parts, root, load = (address) => import(address) }) {
const game = { recipes, parts, root, load, made: {}, lost: {} };
const coming = {};
game.need = (name) => game.made[name] ?? makeModule(game, name);
game.part = async (name) => {
if (!recipes[name]) await (coming[name] ??= fetchPart(game, name).finally(() => delete coming[name]));
return game.need(name);
};
return { need: game.need, part: game.part };
}
const { need } = createModules({
recipes: {
'src/main.js': ($out, $need, $part, $here) => {
const { startApp } = $need('src/app.js');
const { bringLetters } = $need('src/letters.js');
window.HO_GAME = startApp({
doc: document,
win: window,
root: document.getElementById('app'),
live: document.getElementById('live'),
canvas: document.getElementById('stage'),
});
window.HO_GAME.ready.then(() => document.getElementById('start')?.remove());
bringLetters(window);
if (location.pathname.startsWith('/hack-overflow/') && !navigator.connection?.saveData) addEventListener('load', () => navigator.serviceWorker?.register('/game-sw.js', { scope: '/hack-overflow/' }).catch(() => {}));
},
'src/letters.js': ($out, $need, $part, $here) => {
Object.assign($out, { bringLetters });
const { loadAgain } = $need('src/again.js');
const FILE = new URL('../assets/fonts/VT323-Regular.woff2', $here);
const NAME = 'VT323';
async function bringLetters(win) {
const { fonts } = win.document;
const load = async (place) => fonts.add(await new win.FontFace(NAME, `url('${place(FILE)}')`).load());
await fonts.load(`1em ${NAME}`).catch(() => loadAgain(load, win)).catch(() => null);
}
},
'src/again.js': ($out, $need, $part, $here) => {
Object.assign($out, { loadAgain });
const FIRST_WAIT = 800;
const SECOND_WAIT = 2500;
const rest = (win, wait) => new Promise((resolve) => { win.setTimeout(resolve, wait); });
const plain = (address) => `${address}`;
const anew = (address) => `${address}?again=${Date.now()}`;
async function loadAgain(load, win = globalThis) {
let place = plain;
for (const wait of [FIRST_WAIT, SECOND_WAIT]) {
try {
return await load(place);
} catch {
await rest(win, wait);
place = anew;
}
}
return load(place);
}
Object.assign($out, { anew });
},
'src/app.js': ($out, $need, $part, $here) => {
Object.assign($out, { startApp });
const { loadAgain } = $need('src/again.js');
const { analytics: pageAnalytics } = $need('src/analytics.js');
const { bring } = $need('src/bring.js');
const { lacksTwist } = $need('src/core/levels.js');
const { hasPower } = $need('src/core/room/powers.js');
const { ringAtHome, useKeys } = $need('src/game/flow/board-state.js');
const { createGame } = $need('src/game/game.js');
const { openSave, resetSave, solvedKeys } = $need('src/game/record.js');
const { createEffects } = $need('src/view/effects.js');
const { bindInput } = $need('src/view/input.js');
const { createScene } = $need('src/view/scene.js');
const { createShell } = $need('src/view/shell.js');
const { createSound } = $need('src/view/sound.js');
const { createStage } = $need('src/view/stage.js');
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
app.kit.sound.setSoft(app.game.state.record.audible === null);
app.locks.screen?.setMuted(!on);
startMusic(app);
},
'lock-open': openLock,
'rooms-opened': (app, { rooms }) => openZones(app, rooms),
'room-enter': (app, { room }) => {
bringRule(app, room);
if (app.game.state.isAudible) app.music.load();
},
};
const KEYS = {
confirm: (app) => app.game.confirm(),
map: goBack,
sound: toggleSound,
power: ({ game }) => game.pressPower(),
};
function goBack({ game, locks }) {
if (locks.screen?.isOpen()) locks.screen.leave();
else if (game.state.mode === 'lock') game.lockLeft();
else game.toBoard();
}
function toggleSound({ game }) {
game.setSound(!game.state.isAudible);
}
function startMusic(app) {
const { game, music, bring } = app;
const { state } = game;
const isWanted = () => !app.stopped && state.isAudible && state.mode !== 'lock';
if (state.isAudible) bring({ part: 'music', load: music.load, isWanted, use() {} });
}
function movesScene(app) {
const waited = app.wait > 0;
app.wait = 0;
return Boolean(app.kit.stage.world?.skip()) || waited;
}
function pressKey(app, name) {
app.kit.sound.wake();
if (name !== 'sound' && movesScene(app)) return true;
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
act(app);
app.page.canvas.focus();
};
const onward = (act) => thenCanvas(() => {
movesScene(app);
act(app);
});
return {
map: onward(goBack), sound: thenCanvas(toggleSound), power: onward(KEYS.power),
skill: onward(({ game }) => game.openSkill()), echo: onward(({ game }) => game.openEcho()), note: thenCanvas(() => {}),
};
}
function save(app) {
const { game, write } = app;
if (app.stopped) return;
const { record } = game.state;
const { audible, mix } = record;
if (!write()) return;
if (record.mix !== mix) {
startAnew(app, openSave);
return;
}
game.refresh();
if (record.audible !== audible) game.setSound(record.audible);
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
practised: andSave(game.practised),
left: (goal) => {
screen.close();
game.lockLeft(goal);
},
sound: game.setSound,
reset: () => resetProgress(app),
track: (name, fields) => analytics.track(name, fields),
};
}
function openLock(app, { kind, id }) {
const { state } = app.game;
const { lock, record, newcomer } = state;
app.bring({
part: 'lock',
load: app.locks.load,
isWanted: () => !app.stopped && state.mode === 'lock' && state.lock === lock,
use: (screen) => screen.open({ kind, id, record, isFirst: newcomer, isMuted: !state.isAudible }, lockCalls(app, screen)),
exit: [{ act: 'leave', text: 'MAP', call: () => goBack(app) }],
});
}
function createKeeper(win, load, boot) {
let loading = null;
const keeper = { screen: null, load: () => (loading ??= loadAgain(load, win).then(boot).then(keep).catch(fail)), forget };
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
return play ? play.openZones(rooms) : false;
}
const isOnWayIn = ({ mode, flight }) => mode === 'room' || flight?.kind === 'dive' || flight?.kind === 'deeper';
const isWhole = ({ id, worn }) => !lacksTwist(id) && (!worn || hasPower(worn));
function bringRule(app, room) {
const { game } = app;
const { run } = game.state;
app.bring({
part: 'rule',
load: async () => await openZones(app, [room]) || isWhole(run),
isWanted: () => !app.stopped && game.state.run?.id === room && isOnWayIn(game.state),
use: (_, asks) => (asks ? game.restart() : game.dress()),
});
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
app.music.screen?.hear(event, app.game.state);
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
if (app.stopped) return;
for (const event of events) hear(app, event);
app.music.screen?.step(game.state);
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
if (!app.stopped) app.request = win.requestAnimationFrame(loop);
resolve();
};
app.request = win.requestAnimationFrame(loop);
});
}
function startAnalytics({ analytics, opened, page, loadAnalytics }) {
analytics.whenIdle(async () => {
if (!analytics.wanted()) return;
const client = await loadAgain(loadAnalytics, page.win).catch(() => null);
if (client) analytics.start(opened, client);
});
}
function listen(app, [target, type], heard) {
target.addEventListener(type, heard);
app.removers.push(() => target.removeEventListener(type, heard));
}
function mount(app) {
const { win, doc, canvas } = app.page;
const { stage, sound } = app.kit;
listen(app, [win, 'resize'], stage.fit);
listen(app, [doc, 'visibilitychange'], () => (doc.hidden ? sound.rest() : sound.goOn()));
app.scene = createScene(app.kit);
app.shell = createShell(app.page, shellCalls(app));
app.bring = (plan) => bring({ win, shell: app.shell }, plan);
app.removers.push(bindInput({ canvas, win }, inputHandlers(app)));
}
async function begin(app) {
showWorld(app);
await runLoop(app);
app.locks.load();
startMusic(app);
if (app.game.state.record.audible === null) app.music.load();
const { open, solved } = app.game.state.board;
openZones(app, open.filter((id) => !solved.includes(id)));
if (!app.isRestart) startAnalytics(app);
}
function stop(app) {
app.stopped = true;
app.page.win.cancelAnimationFrame(app.request);
for (const remove of app.removers.splice(0)) remove();
app.locks.screen?.close();
app.shell.stop();
app.worlds.screen?.stop();
app.music.screen?.stop();
}
function storageOf(win) {
try {
return win.localStorage;
} catch {
return null;
}
}
function createKit({ canvas, win, root }, record, kept) {
const calm = win.matchMedia(CALM_QUERY).matches;
const sound = kept?.sound ?? createSound(win);
sound.setMuted(!record.audible);
return { stage: createStage(canvas, win), effects: createEffects(calm), sound, calm, win, root };
}
function loadersOf(options) {
const { loadLock = () => $part('src/lock/boot.js'), loadWorld = () => $part('src/world/index.js') } = options;
const { loadTwists = () => $part('src/twists/index.js'), loadMusic = () => $part('src/music/index.js') } = options;
const { loadAnalytics = () => $part('src/analytics-client.js') } = options;
return { loadLock, loadWorld, loadTwists, loadMusic, loadAnalytics };
}
function openingWait({ state }, { calm, win }) {
const { newcomer, mode } = state;
return newcomer && mode === 'room' && !calm && win.WebGL2RenderingContext ? OPENING_WAIT : 0;
}
function createApp(page, options, kept) {
const { storage = storageOf(page.win), analytics = pageAnalytics } = options;
const { loadLock, loadWorld, loadTwists, loadMusic, loadAnalytics } = loadersOf(options);
const mix = Math.ceil(Math.random() * MIXES);
const { record, isReturning, write } = (kept?.open ?? openSave)(storage, mix);
const opened = { returning: isReturning, locks_cleared: solvedKeys(record).length };
const kit = createKit(page, record, kept);
const { root, calm, sound, win } = kit;
const locks = kept?.locks ?? createKeeper(win, loadLock, (lazy) => lazy.bootLock({ root, calm, sound, win }));
const worlds = createKeeper(win, loadWorld, (lazy) => lazy.createWorld({ win, calm, canvas: page.canvas, lost: () => loseWorld(app) }));
const twists = createKeeper(win, loadTwists, (lazy) => lazy.bootTwists({ win }));
const music = createKeeper(win, loadMusic, (lazy) => lazy.bootMusic({ sound }));
const game = createGame({ record, calm });
const wait = openingWait(game, kit);
const loop = { pointer: null, last: null, request: null, wait, removers: [], stopped: false, scene: null, shell: null, isRestart: Boolean(kept) };
const app = { page, kit, game, write, analytics, loadAnalytics, opened, locks, worlds, twists, music, ...loop };
return app;
}
function startAnew(app, open) {
if (app.stopped) return;
stop(app);
app.start({ sound: app.kit.sound, locks: app.locks, open });
app.page.canvas.focus();
}
function resetProgress(app) {
const { audible } = app.game.state.record;
startAnew(app, (storage, mix) => resetSave(storage, { audible, mix }));
}
function startApp(page, options = {}) {
const live = { app: null };
const start = (kept) => {
const app = createApp(page, options, kept);
Object.assign(app, { start, ready: null });
live.app = app;
mount(app);
app.ready = begin(app);
};
start(null);
return {
get game() { return live.app.game; },
get ready() { return live.app.ready; },
stop: () => stop(live.app),
pixelOf: (point) => live.app.kit.stage.pixelOf(live.app.game.state.inputFrame, point),
};
}
},
'src/view/stage.js': ($out, $need, $part, $here) => {
Object.assign($out, { cameraOn, createStage });
const MAX_RATIO = 2;
const START_CAMERA = { x: 0, y: 0, s: 40 };
const wideOf = ({ wide = 1 }) => wide;
function cameraOn(ctx, size) {
const stage = {
ctx, size,
camera: { ...START_CAMERA },
shift: { x: 0, y: 0 },
world: null,
veil: 1,
useFrame: (frame) => useFrame(stage, frame),
usePixels: () => usePixels(stage),
pointIn: (frame, pixel) => pointIn(stage, frame, pixel),
pixelOf: (frame, point) => pixelOf(stage, frame, point),
};
return stage;
}
function createStage(canvas, win) {
const stage = cameraOn(canvas.getContext('2d'), { width: 0, height: 0, ratio: 1 });
stage.fit = () => fitCanvas(canvas, win, stage.size);
stage.fit();
return stage;
}
function fitCanvas(canvas, win, size) {
const ratio = Math.min(MAX_RATIO, win.devicePixelRatio || 1);
const { innerWidth: width, innerHeight: height } = win;
Object.assign(size, { width, height, ratio });
canvas.width = width * ratio;
canvas.height = height * ratio;
canvas.style.width = `${width}px`;
canvas.style.height = `${height}px`;
}
function pixelOf({ camera, size }, frame, point) {
return [
(frame.x + point[0] * frame.k - camera.x) * camera.s * wideOf(camera) + size.width / 2,
(frame.y + point[1] * frame.k - camera.y) * camera.s + size.height / 2,
];
}
function pointIn({ camera, size }, frame, [px, py]) {
return [
((px - size.width / 2) / (camera.s * wideOf(camera)) + camera.x - frame.x) / frame.k,
((py - size.height / 2) / camera.s + camera.y - frame.y) / frame.k,
];
}
function useFrame(stage, frame) {
const { ratio } = stage.size;
const scale = frame.k * stage.camera.s;
const [left, top] = pixelOf(stage, frame, [0, 0]);
const { shift, ctx } = stage;
ctx.setTransform(ratio * scale * wideOf(stage.camera), 0, 0, ratio * scale, ratio * (left + shift.x), ratio * (top + shift.y));
return scale;
}
function usePixels({ ctx, size }) {
ctx.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
}
Object.assign($out, { wideOf });
},
'src/view/sound.js': ($out, $need, $part, $here) => {
Object.assign($out, { createSound });
const LIMIT = { threshold: -10, knee: 8, ratio: 12, attack: 0.002, release: 0.12 };
const TONE = { seconds: 0.1, type: 'square', volume: 0.18, delay: 0, lowpass: 0 };
const NOISE = { seconds: 0.12, volume: 0.2, highpass: 200, lowpass: 9000, delay: 0 };
const SOFT = 0.5;
const ATTACK = 0.004;
const HOLD = 0.35;
const SILENT = 0.0008;
const TAIL = 0.03;
const LOWEST_TONE = 20;
const LOWEST_NOISE = 60;
const BASE_NOTE = 392;
const SEMITONES = 12;
const SCALE = Object.freeze('0 2 4 7 9 12 14 16 19 21 24 26 28 31'.split(' ').map(Number));
function openOutput(context) {
const limiter = context.createDynamicsCompressor();
for (const [name, value] of Object.entries(LIMIT)) limiter[name].value = value;
const master = context.createGain();
chain(limiter, master, context.destination);
return { out: limiter, master };
}
function holdAndFade(gain, { volume, start, seconds }) {
gain.setValueAtTime(volume, start + seconds * HOLD);
gain.exponentialRampToValueAtTime(SILENT, start + seconds);
}
function filterNode(context, type, frequency) {
const filter = context.createBiquadFilter();
filter.type = type;
filter.frequency.value = frequency;
return filter;
}
function chain(...nodes) {
nodes.reduce((from, to) => {
from.connect(to);
return to;
});
}
function playTone({ context, out }, frequency, look) {
const { to = frequency, seconds, type, volume, delay, lowpass } = { ...TONE, ...look };
const start = context.currentTime + delay;
const oscillator = context.createOscillator();
oscillator.type = type;
oscillator.frequency.setValueAtTime(frequency, start);
oscillator.frequency.exponentialRampToValueAtTime(Math.max(LOWEST_TONE, to), start + seconds);
const envelope = context.createGain();
envelope.gain.setValueAtTime(0, start);
envelope.gain.linearRampToValueAtTime(volume, start + ATTACK);
holdAndFade(envelope.gain, { volume, start, seconds });
const filters = lowpass ? [filterNode(context, 'lowpass', lowpass)] : [];
chain(oscillator, ...filters, envelope, out);
oscillator.start(start);
oscillator.stop(start + seconds + TAIL);
}
function whiteNoise(context) {
const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
const data = buffer.getChannelData(0);
for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
return buffer;
}
function playNoise({ context, out, buffer }, look) {
const full = { ...NOISE, ...look };
const { seconds, volume, highpass, lowpass, delay, to = lowpass } = full;
const start = context.currentTime + delay;
const source = context.createBufferSource();
source.buffer = buffer;
source.loop = true;
const high = filterNode(context, 'highpass', highpass);
const low = context.createBiquadFilter();
low.type = 'lowpass';
low.frequency.setValueAtTime(lowpass, start);
low.frequency.exponentialRampToValueAtTime(Math.max(LOWEST_NOISE, to), start + seconds);
const envelope = context.createGain();
envelope.gain.setValueAtTime(volume, start);
holdAndFade(envelope.gain, { volume, start, seconds });
chain(source, high, low, envelope, out);
source.start(start, Math.random());
source.stop(start + seconds + TAIL);
}
function openAudio(win) {
if (!win.AudioContext) return null;
try {
const context = new win.AudioContext();
return { context, ...openOutput(context), buffer: null };
} catch {
return null;
}
}
function frequencyOf(index, base = BASE_NOTE) {
return base * 2 ** (SCALE[Math.min(index, SCALE.length - 1)] / SEMITONES);
}
function createVoices(audible) {
let shape = (look) => look;
return {
shapeWith(next) {
shape = next;
},
tone(frequency, look) {
const audio = audible();
const shaped = audio && shape({ ...look, frequency });
if (shaped) playTone(audio, shaped.frequency, shaped);
},
noise(look) {
const audio = audible();
const shaped = audio && shape({ ...look });
if (!shaped) return;
audio.buffer ??= whiteNoise(audio.context);
playNoise(audio, shaped);
},
};
}
function createAudio(win) {
let audio = null;
let level = 1;
const goOn = () => {
if (audio && audio.context.state !== 'running') audio.context.resume();
};
return {
rig: () => audio,
wake() {
audio ??= openAudio(win);
if (audio) audio.master.gain.value = level;
goOn();
},
setLevel(next) {
level = next;
if (audio) audio.master.gain.value = level;
},
rest: () => audio?.context.suspend(),
goOn,
};
}
function createSound(win) {
const audio = createAudio(win);
let muted = false;
return {
...audio,
...createVoices(() => (muted ? null : audio.rig())),
setMuted(value) {
muted = value;
},
isMuted: () => muted,
setSoft: (isSoft) => audio.setLevel(isSoft ? SOFT : 1),
note: frequencyOf,
buzz(milliseconds) {
if (!muted && win.navigator?.vibrate) win.navigator.vibrate(milliseconds);
},
};
}
},
'src/view/shell.js': ($out, $need, $part, $here) => {
Object.assign($out, { createShell });
const { KERNEL } = $need('src/core/levels.js');
const { hasPower, powerOf } = $need('src/core/room/powers.js');
const { wordsFor } = $need('src/view/device.js');
const { createMapWords } = $need('src/view/map-words.js');
const { add, addButton } = $need('src/view/nodes.js');
const { createNote } = $need('src/view/note.js');
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const liveLayer = (run) => run.layers.at(-1);
const ghostsIn = ({ room }) => room.foes.length + room.stock.length;
function bannerText({ banner }) {
if (!banner) return null;
return sentenceCase(`${banner.title}. ${banner.line}`.replace(/\.?$/, '.'));
}
const sentenceCase = (words) => words.toLowerCase().replace(/(^|\. )\w/g, (start) => start.toUpperCase());
function powerText(name) {
if (!hasPower(name)) return null;
const { title, line } = powerOf(name).words;
return `Power: ${title}. ${sentenceCase(line)}.`;
}
const usedText = (name) => (hasPower(name) ? `${powerOf(name).words.title} used.` : null);
const wonText = (name) => (hasPower(name) ? `You won a power. ${powerText(name)}` : null);
function roomEventText({ event }, state) {
if (event.type === 'power') return usedText(event.name);
return event.type === 'hit' ? bannerText(state) : null;
}
const SCREEN_TEXTS = {
lock: 'Lock screen. Tap the plan that is right and fast.',
echo: 'Echo. Which pattern?',
card: 'Your best solve.',
skill: 'Skill.',
result: 'Your result.',
};
const LIVE_TEXTS = {
'room-enter': (_, { run }) => `Room entered. ${plural(ghostsIn(liveLayer(run)), 'ghost', 'ghosts')}.`,
arrive: (_, state) => bannerText(state),
room: roomEventText,
'power-won': ({ name }) => wonText(name),
worn: ({ name }) => powerText(name),
'power-told': ({ name }) => powerText(name),
'layer-clear': ({ layer }, { run }) => `Layer ${layer + 1} of ${run.depth} cleared.`,
loss: () => 'Layer lost. It starts again.',
'lock-open': ({ kind }) => SCREEN_TEXTS[kind],
'rooms-opened': ({ rooms }) => `${plural(rooms.length, 'new room is', 'new rooms are')} open.`,
'kernel-open': () => 'The kernel is open.',
refused: ({ room }) => `Locked. Open ${room === KERNEL.id ? 'all 24 rooms' : 'the room beside it'} first.`,
ending: () => 'Kernel overflowed. All 24 locks are open.',
};
function addCorner(page, calls) {
const corner = add(page.doc, page.root, { tag: 'div', class: 'shell-corner' });
const skill = addButton(page, corner, { act: 'skill', text: 'SKILL', call: calls.skill });
const echo = addButton(page, corner, { act: 'echo', text: 'ECHO', call: calls.echo });
skill.hidden = true;
echo.hidden = true;
return { skill, echo };
}
function syncCorner({ skill, echo }, { mode, board }) {
const onBoard = mode === 'board';
skill.hidden = !(onBoard && board.hasSkill);
echo.hidden = !(onBoard && board.echo);
setFlag(echo, 'data-pulse', board.echo === 'new');
}
function createPowerButton(page, calls) {
const button = addButton(page, page.root, { act: 'power', text: '', call: calls.power });
button.hidden = true;
let shown = '';
return (state) => {
const look = powerLook(state);
button.hidden = !look;
if (!look || look.key === shown) return;
shown = look.key;
paintPowerButton(button, look);
};
}
function powerLook({ power, mode, board }) {
if (!power || !hasPower(power.name)) return null;
const isAside = mode === 'board' && board.hasSkill && Boolean(board.echo);
const isShown = mode === 'board' && Boolean(board.card);
const state = power.ready ? 'ready' : 'used';
return { name: power.name, state, isAside, isShown, key: `${power.name} ${state} ${isAside} ${isShown}` };
}
function setFlag(button, name, isOn) {
if (isOn) button.setAttribute(name, '');
else button.removeAttribute(name);
}
function paintPowerButton(button, { name, state, isAside, isShown }) {
const names = ['shell-button', 'shell-power', `shell-power-${name}`, ...(isAside ? ['shell-power-aside'] : [])];
button.setAttribute('class', names.join(' '));
button.setAttribute('data-state', state);
setFlag(button, 'data-pulse', isShown);
button.setAttribute('aria-label', powerText(name));
button.querySelector('.shell-face').textContent = powerOf(name).words.title;
}
function syncShell({ map, sound, corner, power }, state) {
const inRoom = state.mode === 'room' || state.flight?.kind === 'deeper';
map.hidden = !inRoom || state.newcomer;
sound.hidden = state.mode === 'lock';
sound.setAttribute('aria-pressed', String(state.isAudible));
syncCorner(corner, state);
power(state);
}
function liveTextOf(event, state) {
return Object.hasOwn(LIVE_TEXTS, event.type) ? LIVE_TEXTS[event.type](event, state) : null;
}
function createBannerWords() {
let last = null;
return (state, heard) => {
const text = bannerText(state);
const isNew = text && text !== last && !heard.includes(text);
last = text;
return isNew ? [text] : [];
};
}
function createPowerWords() {
const told = new WeakMap();
return ({ mode, run, power }) => {
if (mode !== 'room' || !power || told.get(run) === power.name) return [];
const text = powerText(power.name);
if (!text) return [];
told.set(run, power.name);
return [text];
};
}
function createVoice({ live, win }) {
const fit = wordsFor(win);
const mapWords = createMapWords(win);
const bannerWords = createBannerWords();
const powerWords = createPowerWords();
let heard = [];
return {
hear(text) {
heard.push(text);
live.textContent = fit(heard.join(' '));
},
sync(state) {
const news = [...bannerWords(state, heard), ...powerWords(state), ...mapWords(state)];
if (news.length) live.textContent = fit([...heard, ...news].join(' '));
heard = [];
},
};
}
function addNodes(page, calls) {
const nodes = {
map: addButton(page, page.root, { act: 'map', text: 'MAP', call: calls.map }),
sound: addButton(page, page.root, { act: 'sound', text: 'SOUND', call: calls.sound }),
corner: addCorner(page, calls),
power: createPowerButton(page, calls),
};
nodes.map.hidden = true;
nodes.sound.hidden = true;
return nodes;
}
function buildShell(page, calls) {
const before = new Set(page.root.children);
const nodes = addNodes(page, calls);
const note = createNote(page, calls.note);
const voice = createVoice(page);
return { nodes, note, voice, added: [...page.root.children].filter((node) => !before.has(node)) };
}
function createShell(page, calls) {
const { added, nodes, note, voice } = buildShell(page, calls);
return {
stop: () => added.forEach((node) => node.remove()),
sync(state) {
syncShell(nodes, state);
note.sync(state);
voice.sync(state);
},
note(look) {
note.show(look);
voice.hear(sentenceCase(look.text));
},
dropNote: note.drop,
hear: (event, state) => {
const text = liveTextOf(event, state);
if (text) voice.hear(text);
},
};
}
},
'src/view/note.js': ($out, $need, $part, $here) => {
Object.assign($out, { createNote });
const { add, addButton } = $need('src/view/nodes.js');
const ORDER = ['lock', 'rule', 'music'];
const BLIND = 400;
function fill(page, box, note) {
box.hidden = !note;
box.replaceChildren();
if (!note) return;
box.setAttribute('data-part', note.part);
add(page.doc, box, { tag: 'p', text: note.text });
for (const button of note.buttons) addButton(page, box, button);
}
function createBox(page) {
const box = add(page.doc, page.root, { tag: 'div', class: 'shell-note', hidden: '' });
let shown = null;
let blind = null;
function put(note) {
if (note === shown) return;
shown = note;
fill(page, box, note);
page.win.clearTimeout(blind);
blind = page.win.setTimeout(() => { blind = null; }, BLIND);
}
return { put, takesPress: () => blind === null };
}
function createStack(box) {
const notes = new Map();
const refresh = () => box.put(notes.get(ORDER.find((part) => notes.has(part))) ?? null);
function drop(part, plan) {
if (plan && notes.get(part)?.plan !== plan) return;
if (notes.delete(part)) refresh();
}
return {
drop,
put(note) {
notes.set(note.part, note);
refresh();
},
follow(mode) {
for (const note of notes.values()) {
note.place ??= mode;
if (note.place !== mode) drop(note.part);
}
},
};
}
function createNote(page, pressed) {
const box = createBox(page);
const stack = createStack(box);
const pressOf = (part, { call }) => () => {
if (!box.takesPress()) return;
stack.drop(part);
pressed();
call();
};
return {
show(note) {
const buttons = note.buttons.map((one) => ({ ...one, call: pressOf(note.part, one) }));
stack.put({ ...note, buttons });
},
drop: stack.drop,
sync: ({ mode }) => mode !== 'flight' && stack.follow(mode),
};
}
},
'src/view/nodes.js': ($out, $need, $part, $here) => {
Object.assign($out, { add, addButton });
function add(doc, parent, look) {
const { tag, text = '', ...attributes } = look;
const node = doc.createElement(tag);
node.textContent = text;
for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
parent.append(node);
return node;
}
function addButton({ doc }, parent, { act, text, call }) {
const button = add(doc, parent, { tag: 'button', type: 'button', class: `shell-button shell-${act}`, 'data-act': act });
add(doc, button, { tag: 'span', class: 'shell-face', text });
button.addEventListener('click', () => call());
return button;
}
},
'src/view/map-words.js': ($out, $need, $part, $here) => {
Object.assign($out, { createMapWords });
const { ROOMS } = $need('src/core/levels.js');
const { hasMouse } = $need('src/view/device.js');
const WAYS = { keys: 'Arrow keys choose a room, Enter goes in.', finger: 'Tap a room to go in.' };
const mapText = ({ solved }, way) => `Map. ${solved.length} of ${ROOMS.length} locks open. ${way}`;
function stateText({ solved, pending, stars }, id) {
if (pending.includes(id)) return 'The ghosts are gone, its lock waits.';
if (!solved.includes(id)) return 'Open.';
const earned = Object.values(stars[id]);
return `Solved, ${earned.filter(Boolean).length} of ${earned.length} stars.`;
}
function roomText(board, id) {
const place = ROOMS.findIndex((room) => room.id === id) + 1;
return `${place ? `Room ${place}` : 'The kernel'}. ${stateText(board, id)}`;
}
const spoken = (words) => `${words.replace('\n', '. ')}.`;
const echoText = ({ board, hint }) => (board.echoSolved ? [spoken(hint)] : []);
const callText = ({ call }) => (call ? [spoken(call.words)] : []);
function newsOf(state, room, { isBack, isMoved, way }) {
const { board } = state;
const isNews = Boolean(room) && (isBack || isMoved);
const back = isBack ? [...echoText(state), mapText(board, way), ...callText(state)] : [];
return [...back, ...(isNews ? [roomText(board, room)] : [])];
}
function createMapWords(win) {
const way = hasMouse(win) ? WAYS.keys : WAYS.finger;
let before = { mode: null, room: null };
return (state) => {
const { mode, board } = state;
const room = mode === 'board' ? board.selected ?? null : null;
const isBack = mode === 'board' && before.mode !== null && before.mode !== 'board';
const isMoved = room !== before.room;
before = { mode, room };
return newsOf(state, room, { isBack, isMoved, way });
};
}
},
'src/view/device.js': ($out, $need, $part, $here) => {
Object.assign($out, { wordsFor });
const MOUSE = '(hover: hover) and (pointer: fine)';
const MOUSE_WORDS = {
TAP: 'CLICK', Tap: 'Click', tap: 'click', HOLD: 'MOVE', Hold: 'Move', 'LET GO': 'CLICK', 'Let go': 'Click',
};
const FINGER_WORDS = new RegExp(`\\b(${Object.keys(MOUSE_WORDS).join('|')})\\b`, 'g');
const hasMouse = (win) => win.matchMedia(MOUSE).matches;
function wordsFor(win) {
if (!hasMouse(win)) return (text) => text;
return (text) => text.replace(FINGER_WORDS, (word) => MOUSE_WORDS[word]);
}
Object.assign($out, { hasMouse });
},
'src/core/levels.js': ($out, $need, $part, $here) => {
Object.assign($out, { roomById, openRooms, layerSpec });
const { PLACES, sharedWall } = $need('src/core/board.js');
const { distance, farPoint, reach, rimOf, rimPoint } = $need('src/core/geometry.js');
const { SHAPES } = $need('src/core/levels/shapes.js');
const { KERNEL_LAYERS, NODES } = $need('src/core/levels/tables.js');
const { hashText, seeded } = $need('src/core/random.js');
const { spiderPlace } = $need('src/core/room/spiders.js');
const { hasTwist, twistOf } = $need('src/core/room/twists.js');
const { gapTo, wallsOf } = $need('src/core/walls.js');
const SECTORS = [
{ id: 'hash', name: 'ARRAYS & HASHING', place: 'THE ARCHIVE', colour: 'teal', rule: 'link' },
{ id: 'two-pointers', name: 'TWO POINTERS', place: 'THE NARROWS', colour: 'blue', rule: 'twin' },
{ id: 'stack', name: 'STACK', place: 'THE HARBOUR', colour: 'pink', rule: 'shield' },
{ id: 'binary-search', name: 'BINARY SEARCH', place: 'THE STEPWELL', colour: 'amber', rule: 'dark' },
{ id: 'window', name: 'SLIDING WINDOW', place: 'THE NIGHT LINE', colour: 'green', rule: 'band' },
{ id: 'kernel', name: 'KERNEL', place: 'THE MACHINE', colour: 'ink', rule: 'last' },
];
const KERNEL_NODE = { id: 'kernel', sector: 5, from: [], layers: KERNEL_LAYERS };
const KERNEL_PIECE = 24;
const hasBoss = ({ foes }) => foes.includes('#');
function roomOf({ id, sector, from, layers }, index) {
return { id, sector, from, index, ...PLACES[index], depth: layers.length, boss: layers.some(hasBoss) };
}
const ROOMS = NODES.map(roomOf);
const KERNEL = { ...roomOf(KERNEL_NODE, KERNEL_PIECE), kernel: true };
const LINES = Object.fromEntries([...NODES, KERNEL_NODE].map(({ id, layers }) => [id, layers]));
const lacksTwist = (id) => LINES[id].some(({ twist }) => twist && !hasTwist(twist));
function roomById(id) {
return id === KERNEL.id ? KERNEL : ROOMS.find((room) => room.id === id);
}
function openRooms(solved) {
const done = new Set(solved);
const isOpen = ({ id, from }) => !from.length || done.has(id) || from.some((other) => done.has(other));
const open = ROOMS.filter(isOpen).map((room) => room.id);
if (ROOMS.every((room) => done.has(room.id))) open.push(KERNEL.id);
return open;
}
const PIECE = '*';
const FOE_TRIES = 30;
const NEAR_MIDDLE = 0.15;
const SPREAD = 0.6;
const CLEAR_OF_START = 3.6;
const CLEAR_OF_TWIN = 3;
const FULL_TURN = Math.PI * 2;
const DIAGONAL = 0.45;
const OFF_AXIS = 0.5;
const PACE = { least: 0.88, spread: 0.24 };
const BAND = { width: 4.2, reach: 3.4, rate: 0.95 };
const SPIDER_PACE = { base: 1.5, perFoeSpeed: 0.05 };
const BOSS = { boss: true, radius: 1.15, pace: 0.55 };
function sampleSpot(shape, random) {
const angle = random() * FULL_TURN;
const way = [Math.cos(angle), Math.sin(angle)];
const span = reach(shape, [0, 0], way) * (NEAR_MIDDLE + SPREAD * Math.sqrt(random()));
return [way[0] * span, way[1] * span];
}
function roomAround(spot, { shape, start, twin, wide }, foes) {
const gaps = foes.map((foe) => distance(spot, [foe.x, foe.y]) - (foe.radius ?? 0));
if (twin) gaps.push(distance(spot, twin) - CLEAR_OF_TWIN);
if (wide) gaps.push(...wallsOf(shape).map((wall) => gapTo(wall, spot)));
return Math.min(distance(spot, start) - CLEAR_OF_START, ...gaps) - wide;
}
function freeSpot(ground, foes, random) {
let best = null;
let most = -Infinity;
for (let i = 0; i < FOE_TRIES; i += 1) {
const spot = sampleSpot(ground.shape, random);
const free = roomAround(spot, ground, foes);
if (free > most) {
most = free;
best = spot;
}
}
return best;
}
function velocity(speed, random) {
let angle = random() * FULL_TURN;
if (Math.abs(Math.sin(2 * angle)) < DIAGONAL) angle += OFF_AXIS;
const pace = speed * (PACE.least + PACE.spread * random());
return { vx: Math.cos(angle) * pace, vy: Math.sin(angle) * pace };
}
const keyOfLetter = (letter) => letter.charCodeAt(0) - 'a'.charCodeAt(0);
function markOf(mark) {
if (mark === '#') return BOSS;
if (/[a-z]/.test(mark)) return { key: keyOfLetter(mark) };
return /\d/.test(mark) ? { order: Number(mark) } : {};
}
function placeFoes(ground, line, random) {
const foes = [];
for (const mark of line.foes + (line.late ?? '')) {
const marks = markOf(mark);
const [spotX, spotY] = freeSpot({ ...ground, wide: marks.radius ?? 0 }, foes, random);
const late = hasTwist(line.twist) && foes.length >= line.foes.length ? { late: true } : {};
foes.push({ x: spotX, y: spotY, ...velocity(line.speed, random), ...marks, ...late });
}
return foes;
}
function doorOf({ index, from, x: midX, y: midY, k }) {
const [first, second] = sharedWall(index, roomById(from[0]).index);
return [((first[0] + second[0]) / 2 - midX) / k, ((first[1] + second[1]) / 2 - midY) / k];
}
function groundOf(room, line) {
const onPiece = line.shape === PIECE;
const shape = onPiece ? room.shape : SHAPES[line.shape];
const start = onPiece && room.from.length ? doorOf(room) : [0, reach(shape, [0, 0], [0, 1])];
return { shape, start, twin: line.twin ? farPoint(shape, start) : null };
}
function spidersOf({ shape, start, twin }, line) {
if (!line.spider) return [];
const rim = rimOf(shape);
const [left, top] = rimPoint(rim, spiderPlace(rim, start, twin));
return [{ at: [left, top], speed: SPIDER_PACE.base + SPIDER_PACE.perFoeSpeed * line.speed }];
}
const HAS_RULE = {
spider: ({ spider }) => spider,
twin: ({ twin }) => twin,
shield: ({ foes, late = '' }) => /\d/.test(foes + late),
link: ({ foes }) => /[a-z]/.test(foes),
dark: ({ dark }) => dark,
band: ({ band }) => band,
};
function rulesOf(line, twist) {
const { instead } = twistOf(twist);
const others = Object.keys(HAS_RULE).filter((rule) => rule !== instead && HAS_RULE[rule](line));
return twist ? [twist, ...others] : others;
}
function twistsOf(line) {
const twist = hasTwist(line.twist) ? line.twist : null;
return {
twin: Boolean(line.twin),
dark: Boolean(line.dark),
band: line.band ? { ...BAND } : null,
twist,
plan: line.plan,
rules: rulesOf(line, twist),
};
}
function layerSpec(roomId, index, ease = 1) {
const line = LINES[roomId][index];
const ground = groundOf(roomById(roomId), line);
const foes = placeFoes(ground, line, seeded(hashText(`${roomId}:${index}:${line.seed}`)));
const { shape, start } = ground;
return {
id: roomId, index, shape, start, foes, need: line.need, ...twistsOf(line), spiders: spidersOf(ground, line), ease,
free: Boolean(line.free),
};
}
Object.assign($out, { SECTORS, ROOMS, KERNEL, lacksTwist, keyOfLetter });
},
'src/core/walls.js': ($out, $need, $part, $here) => {
Object.assign($out, { wallsOf });
const { centerOf, distance, edgesOf } = $need('src/core/geometry.js');
const SHORT_WALL = 1e-6;
const known = new WeakMap();
function inwardWall([from, to], center) {
const length = distance(from, to);
let normal = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
let depth = (center[0] - from[0]) * normal[0] + (center[1] - from[1]) * normal[1];
if (depth < 0) {
normal = [-normal[0], -normal[1]];
depth = -depth;
}
return { from, normal, depth };
}
function makeWalls(shape) {
const center = centerOf(shape);
const long = edgesOf(shape).filter(([from, to]) => distance(from, to) >= SHORT_WALL);
return long.map((edge) => inwardWall(edge, center));
}
function wallsOf(shape) {
if (!known.has(shape)) known.set(shape, makeWalls(shape));
return known.get(shape);
}
const gapTo = ({ from, normal }, [left, top]) => (left - from[0]) * normal[0] + (top - from[1]) * normal[1];
Object.assign($out, { gapTo });
},
'src/core/geometry.js': ($out, $need, $part, $here) => {
Object.assign($out, { ngon, box, areaOf, centerOf, distance, sideOf, halfOf, reach, holds, segmentDistance, rimOf, rimPoint, rimPosition, farPoint });
const PARALLEL = 1e-9;
const EDGE_SLACK = 1e-6;
const SHORT_EDGE = 1e-6;
const WALL_SLACK = 0.02;
const NO_SPAN = 1e-9;
const UNREACHED = 1e9;
const FAR_NUDGE = 0.01;
const FULL_TURN = Math.PI * 2;
const TOP = -Math.PI / 2;
const edgesOf = (shape) => shape.map((from, i) => [from, shape[(i + 1) % shape.length]]);
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const between = (from, to, part) => [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
function ngon(sides, radii, turn = TOP) {
return Array.from({ length: sides }, (_, i) => {
const angle = turn + (i / sides) * FULL_TURN;
return [Math.cos(angle) * radii[0], Math.sin(angle) * radii[1]];
});
}
function box(width, height) {
const [right, bottom] = [width / 2, height / 2];
return [[-right, -bottom], [right, -bottom], [right, bottom], [-right, bottom]];
}
function areaOf(shape) {
let twice = 0;
for (const [from, to] of edgesOf(shape)) twice += from[0] * to[1] - to[0] * from[1];
return Math.abs(twice) / 2;
}
function centerOf(shape) {
const sum = [0, 0];
for (const corner of shape) {
sum[0] += corner[0];
sum[1] += corner[1];
}
return [sum[0] / shape.length, sum[1] / shape.length];
}
function distance(first, second) {
return Math.hypot(second[0] - first[0], second[1] - first[1]);
}
function sideOf({ from, to }, point) {
return (to[0] - from[0]) * (point[1] - from[1]) - (to[1] - from[1]) * (point[0] - from[0]);
}
function halfOf(shape, line, sign) {
const part = [];
for (const [from, to] of edgesOf(shape)) {
const here = sideOf(line, from) * sign;
const next = sideOf(line, to) * sign;
if (here >= 0) part.push(from);
const crosses = (here > 0 && next < 0) || (here < 0 && next > 0);
if (crosses) part.push(between(from, to, here / (here - next)));
}
return part;
}
function hitDistance(origin, direction, [from, to]) {
const [ex, ey] = [to[0] - from[0], to[1] - from[1]];
const spread = direction[0] * ey - direction[1] * ex;
if (Math.abs(spread) < PARALLEL) return 0;
const [ox, oy] = [from[0] - origin[0], from[1] - origin[1]];
const onEdge = (ox * direction[1] - oy * direction[0]) / spread;
const within = onEdge >= -EDGE_SLACK && onEdge <= 1 + EDGE_SLACK;
return within ? (ox * ey - oy * ex) / spread : 0;
}
function reach(shape, origin, direction) {
let best = 0;
for (const edge of edgesOf(shape)) {
const found = hitDistance(origin, direction, edge);
if (found > best) best = found;
}
return best;
}
function holds(shape, point) {
const center = centerOf(shape);
return edgesOf(shape).every(([from, to]) => {
const length = distance(from, to);
if (length <= SHORT_EDGE) return true;
const line = { from, to };
return sideOf(line, point) * Math.sign(sideOf(line, center)) >= -WALL_SLACK * length;
});
}
function footOn(point, from, to) {
const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
const span = dx * dx + dy * dy || NO_SPAN;
const part = clamp01(((point[0] - from[0]) * dx + (point[1] - from[1]) * dy) / span);
return { part, gap: Math.hypot(point[0] - from[0] - dx * part, point[1] - from[1] - dy * part) };
}
function segmentDistance(point, line) {
return footOn(point, line.from, line.to).gap;
}
function rimOf(shape) {
let length = 0;
const marks = [0];
for (const [from, to] of edgesOf(shape)) {
length += distance(from, to);
marks.push(length);
}
return { shape, marks, length };
}
function rimPoint({ shape, marks, length }, along) {
const wrapped = ((along % length) + length) % length;
let i = 0;
while (marks[i + 1] < wrapped) i += 1;
const [from, to] = [shape[i], shape[(i + 1) % shape.length]];
const point = between(from, to, (wrapped - marks[i]) / (marks[i + 1] - marks[i]));
return [...point, Math.atan2(to[1] - from[1], to[0] - from[0])];
}
function rimPosition({ shape, marks }, point) {
let best = UNREACHED;
let along = 0;
edgesOf(shape).forEach(([from, to], i) => {
const { part, gap } = footOn(point, from, to);
if (gap < best) {
best = gap;
along = marks[i] + distance(from, to) * part;
}
});
return along;
}
function farPoint(shape, point) {
const center = centerOf(shape);
const length = distance(point, center);
const way = [(center[0] - point[0]) / length, (center[1] - point[1]) / length];
const inside = [point[0] + way[0] * FAR_NUDGE, point[1] + way[1] * FAR_NUDGE];
const span = reach(shape, inside, way) + FAR_NUDGE;
return [point[0] + way[0] * span, point[1] + way[1] * span];
}
Object.assign($out, { edgesOf });
},
'src/core/room/twists.js': ($out, $need, $part, $here) => {
Object.assign($out, { release });
const { areaOf, centerOf, holds } = $need('src/core/geometry.js');
const { take } = $need('src/core/room/burst.js');
const { keepInside } = $need('src/core/room/foes.js');
const { UNMEASURED } = $need('src/core/room/rules.js');
const CUT_SEEN = 0.8;
const PLAIN = {
ground: { roof: 0, beside: 0, below: 0, rows: 1 },
over: () => 0,
create: () => null,
step() {},
spotAt: () => null,
landing: () => ({ lines: [], patch: { lit: CUT_SEEN }, mark: null }),
opens: () => true,
links: (room, first, foe) => first.key !== undefined && foe.key === first.key,
slices: () => false,
fells: () => true,
slice: take,
advice: () => null,
};
const groundRound = (room) => ({ ...room.twist.ground, roof: room.twist.ground.roof + room.twist.over(room) });
const known = {};
const useTwists = (table) => Object.assign(known, table);
const hasTwist = (name) => Object.hasOwn(known, name ?? '');
const twistOf = (name) => (hasTwist(name) ? known[name] : PLAIN);
const largest = (pockets) => pockets.reduce((most, pocket) => (areaOf(pocket.shape) > areaOf(most.shape) ? pocket : most));
function release(room, foe, point) {
const pocket = room.pockets.find(({ shape }) => holds(shape, point)) ?? largest(room.pockets);
const [left, top] = holds(pocket.shape, point) ? point : centerOf(pocket.shape);
room.stock.splice(room.stock.indexOf(foe), 1);
room.foes.push(Object.assign(foe, { x: left, y: top, pocket, seen: 1, near: UNMEASURED }));
keepInside(room, foe);
room.events.push({ type: 'release', id: foe.id, x: foe.x, y: foe.y });
}
Object.assign($out, { PLAIN, groundRound, useTwists, hasTwist, twistOf });
},
'src/core/room/rules.js': ($out, $need, $part, $here) => {
Object.assign($out, { foeIsOpen, speedFactor, pressureIn, pressureOf });
const { areaOf } = $need('src/core/geometry.js');
const RULES = {
radius: 0.46, dash: 60, need: 0.13, more: 0.22, last: 1.6, near: 0.45, heat: 0.018, heatMax: 1.6,
hearts: 3, chain: 0.12, spiderReach: 0.6, grace: 0.9, flee: 15, back: 7, rest: 4,
};
const UNMEASURED = 9;
const BAND_SLOW = 0.14;
const BAND_FAST = 1.2;
const radiusOf = (foe) => foe.radius ?? RULES.radius;
const sizeOf = (foe) => radiusOf(foe) / RULES.radius;
function foeIsOpen(room, foe) {
return (foe.order === undefined || !room.foes.some((other) => other.order < foe.order)) && room.twist.opens(room, foe);
}
const isShielded = (room, foe) => !foeIsOpen(room, foe) && !room.twist.slices(room, foe);
function speedFactor(room, foe) {
const pace = foe.pace ?? 1;
if (!room.band) return pace;
return pace * (Math.abs(foe.x - room.band.x) < room.band.width / 2 ? BAND_SLOW : BAND_FAST);
}
const foesIn = (foes, pocket) => foes.filter((foe) => foe.pocket === pocket);
const pocketsOf = (room) => room.pockets
.map((pocket) => ({ pocket, shape: pocket.shape, foes: foesIn(room.foes, pocket) }));
const livePockets = (room) => pocketsOf(room).filter(({ foes }) => foes.length);
const waitingPockets = (room) => pocketsOf(room).filter(({ foes }) => !foes.length);
function pressureIn(room, shape, count) {
const share = areaOf(shape) / room.total;
const alone = room.foes.length + room.stock.length === 1 && !room.foes[0]?.boss ? RULES.last : 1;
const full = room.need * alone * (1 + RULES.more * (count - 1));
return share <= full ? 1 : 1 - Math.log(share / full) / Math.log(1 / full);
}
function pressureOf(room, foe) {
return pressureIn(room, foe.pocket.shape, foesIn(room.foes, foe.pocket).length);
}
Object.assign($out, { RULES, UNMEASURED, radiusOf, sizeOf, isShielded, foesIn, livePockets, waitingPockets });
},
'src/core/room/foes.js': ($out, $need, $part, $here) => {
Object.assign($out, { keepInside, moveFoes });
const { gapTo, wallsOf } = $need('src/core/walls.js');
const { radiusOf, speedFactor } = $need('src/core/room/rules.js');
const SEEN_FADE = 1.25;
const NO_DEPTH = 9;
const FIT = 0.85;
const BUMP = { air: 0.2, pace: 3, stuck: 0.25 };
const BODY = { high: 0.6, reach: 0.55 };
function pushOff(room, foe, { wall, radius }) {
const { normal } = wall;
const gap = gapTo(wall, [foe.x, foe.y]);
if (gap >= radius) return;
foe.x += normal[0] * (radius - gap);
foe.y += normal[1] * (radius - gap);
const toward = foe.dx * normal[0] + foe.dy * normal[1];
if (toward >= 0) return;
foe.dx -= 2 * toward * normal[0];
foe.dy -= 2 * toward * normal[1];
foe.seen = 1;
room.events.push({ type: 'bounce', x: foe.x, y: foe.y });
}
function keepInside(room, foe) {
const walls = wallsOf(foe.pocket.shape);
const depth = Math.min(NO_DEPTH, ...walls.map((wall) => wall.depth));
const radius = Math.min(radiusOf(foe), depth * FIT);
for (const wall of walls) pushOff(room, foe, { wall, radius });
}
const isSteered = ({ spec }, foe) => foe.pace !== spec.foes[foe.id].pace;
function sendBack(room, foe, { way, step }) {
foe.x -= way[0] * step;
foe.y -= way[1] * step;
const toward = foe.dx * way[0] + foe.dy * way[1];
if (toward <= 0 || isSteered(room, foe)) return;
foe.dx -= 2 * toward * way[0];
foe.dy -= 2 * toward * way[1];
foe.seen = 1;
}
function wayFrom(foe, [left, top]) {
const [across, down] = [left - foe.x, top - foe.y];
const gap = Math.hypot(across, down);
return { way: [across / gap, down / gap], gap };
}
function bump(room, [first, second], seconds) {
const { way, gap } = wayFrom(first, [second.x, second.y]);
const lap = radiusOf(first) + radiusOf(second) + BUMP.air - gap;
if (lap <= 0 || !gap) return;
const step = Math.min(lap / 2, BUMP.pace * seconds);
const yields = (foe) => !foe.boss || lap > BUMP.stuck;
if (yields(first)) sendBack(room, first, { way, step });
if (yields(second)) sendBack(room, second, { way: way.map((part) => -part), step });
}
function bumpAll(room, seconds) {
room.foes.forEach((first, i) => {
for (const second of room.foes.slice(i + 1)) if (first.pocket === second.pocket) bump(room, [first, second], seconds);
});
}
function middleOf({ shape }, { x: left, y: top }) {
return wallsOf(shape).reduce((middle, wall) => {
const lack = Math.max(0, BODY.high - gapTo(wall, middle));
return middle.map((at, axis) => at + wall.normal[axis] * lack);
}, [left, top]);
}
function leaveBody(room, foe, { middle, seconds }) {
const { way, gap } = wayFrom(foe, middle);
const lap = BODY.reach + radiusOf(foe) - gap;
if (lap > 0 && gap) sendBack(room, foe, { way, step: Math.min(lap, BUMP.pace * seconds) });
}
function leaveBodies(room, seconds) {
if (room.dash) return;
const middles = [room.hero, room.twin].filter(Boolean).map((body) => middleOf(room, body));
for (const foe of room.foes) for (const middle of middles) leaveBody(room, foe, { middle, seconds });
}
function moveFoes(room, seconds) {
bumpAll(room, seconds);
leaveBodies(room, seconds);
for (const foe of room.foes) {
const travel = speedFactor(room, foe) * room.heat * foe.speed * seconds;
foe.x += foe.dx * travel;
foe.y += foe.dy * travel;
foe.seen = Math.max(0, foe.seen - seconds * SEEN_FADE);
keepInside(room, foe);
}
}
Object.assign($out, { SEEN_FADE });
},
'src/core/room/burst.js': ($out, $need, $part, $here) => {
Object.assign($out, { take, burstsOf, settle });
const { claim } = $need('src/core/room/cut.js');
const { spend } = $need('src/core/room/powers.js');
const { RULES, foeIsOpen, pressureOf } = $need('src/core/room/rules.js');
const isTaken = (room, foe) => room.taken.includes(foe.id);
function nextToBurst(room) {
return room.foes.find((foe) => foe.doomed || isTaken(room, foe))
?? room.foes.find((foe) => foeIsOpen(room, foe) && pressureOf(room, foe) >= 1);
}
const isLinked = (room, first, foe) => first.boss || room.twist.links(room, first, foe);
const sharesPocket = (room, first, foe) => (
foe.pocket === first.pocket && !isTaken(room, first) && foe.order === undefined && foeIsOpen(room, foe));
function doom(room, first, falls) {
if (first.boss) room.stock = [];
for (const foe of room.foes) if (foe !== first && falls(room, first, foe)) foe.doomed = true;
}
function pairUp(room, first, places) {
const partners = room.charge > 0 && !first.boss ? room.power.partners(room, first, places) : [];
if (!partners.length) return;
const falls = (foe) => partners.some((partner) => foe === partner || isLinked(room, partner, foe));
const foes = room.foes.filter(falls).map(({ id }) => id);
room.taken = [...room.taken, ...foes];
spend(room, { x: first.x, y: first.y, foes });
}
const claimBurst = (room, shape) => claim(room, { shape, slide: [0, 0], burst: true }).share;
function freeIfEmpty(room, pocket) {
if (room.foes.some((foe) => foe.pocket === pocket) || (!room.foes.length && room.stock.length)) return 0;
room.pockets.splice(room.pockets.indexOf(pocket), 1);
return claimBurst(room, pocket.shape);
}
function burst(room, foe) {
room.foes.splice(room.foes.indexOf(foe), 1);
room.chain += 1;
const gain = freeIfEmpty(room, foe.pocket);
room.events.push({ type: 'burst', x: foe.x, y: foe.y, chain: room.chain, gain, key: foe.key, boss: foe.boss });
}
function take(room, foe) {
doom(room, foe, isLinked);
burst(room, foe);
room.events.at(-1).sliced = true;
}
const linkedTo = (room, sliced) => room.foes.filter((foe) => sliced.some((one) => isLinked(room, one, foe)));
function burstsOf(room, pockets, doomed = []) {
const isDoomed = (foe) => foe.doomed || doomed.includes(foe);
const foes = room.foes.map((foe) => (
{ ...foe, self: foe, doomed: isDoomed(foe), pocket: pockets.find((pocket) => pocket.foes.includes(foe)) }));
const trial = { ...room, foes: [...foes], pockets: [...pockets], claimed: [], events: [], fuse: 0 };
let before = Infinity;
while (!trial.over && trial.foes.length < before) {
before = trial.foes.length;
trial.fuse = 0;
settle(trial);
}
const bursts = foes.filter((foe) => !trial.foes.includes(foe)).map((foe) => foe.self);
return { bursts, left: trial.pockets, power: trial.events.find(({ type }) => type === 'power') ?? null };
}
function settle(room, places = new Map()) {
if (room.over || room.fuse > 0) return;
const first = nextToBurst(room);
if (first) {
doom(room, first, (...all) => isLinked(...all) || sharesPocket(...all));
pairUp(room, first, places);
burst(room, first);
room.fuse = RULES.chain;
}
if (!room.foes.length && !room.stock.length) {
for (const { shape } of room.pockets.splice(0)) claimBurst(room, shape);
room.over = 'won';
room.events.push({ type: 'won' });
}
}
Object.assign($out, { linkedTo });
},
'src/core/room/powers.js': ($out, $need, $part, $here) => {
Object.assign($out, { spend, landingOf, openLine });
const NONE = {
sleeps: () => true,
landing: () => null,
slices: () => false,
partners: () => [],
guards: () => false,
};
const POWER_NAMES = ['pair', 'twin', 'undo', 'halve', 'express'];
const known = {};
const usePowers = (table) => Object.assign(known, table);
const hasPower = (name) => Object.hasOwn(known, name ?? '');
const powerOf = (name) => (hasPower(name) ? known[name] : NONE);
const useOf = ({ spec }, { x: left, y: top, lines = [], foes = [] }) => (
{ type: 'power', name: spec.power, x: left, y: top, lines, foes }
);
function spend(room, work) {
room.charge = 0;
room.events.push(useOf(room, work));
}
function landingOf(room, paths) {
const { lines, patch, mark } = room.twist.landing(room, paths);
const work = room.charge > 0 ? room.power.landing(room, paths, { lines, patch }) : null;
if (!work) return { lines, patch, mark, power: null };
const change = { ...patch, charge: 0, taken: work.foes };
return { lines: [...lines, ...work.lines], patch: change, mark, power: useOf(room, work) };
}
const isOpened = (room, foe) => (room.charge > 0 || Boolean(room.dash?.opened)) && room.power.slices(room, foe);
const isPassed = (room, foe) => room.twist.slices(room, foe) || isOpened(room, foe);
function openLine(room, { id, x: left, y: top }) {
if (room.dash.opened) return;
room.dash.opened = true;
spend(room, { x: left, y: top, foes: [id] });
}
Object.assign($out, { NONE, POWER_NAMES, usePowers, hasPower, powerOf, useOf, isOpened, isPassed });
},
'src/core/room/cut.js': ($out, $need, $part, $here) => {
Object.assign($out, { cutPockets, cutAll, claim });
const { areaOf, halfOf, sideOf } = $need('src/core/geometry.js');
const CORNERS = 3;
const SLIVER = 0.05;
function splitPocket({ shape, foes }, line) {
const shapes = [halfOf(shape, line, 1), halfOf(shape, line, -1)];
if (shapes.some((part) => part.length < CORNERS || areaOf(part) < SLIVER)) return null;
const left = foes.filter((foe) => sideOf(line, [foe.x, foe.y]) > 0);
const right = foes.filter((foe) => !left.includes(foe));
return [{ shape: shapes[0], foes: left }, { shape: shapes[1], foes: right }];
}
function cutPockets(pockets, line) {
const kept = [];
const freed = [];
for (const pocket of pockets) {
const halves = splitPocket(pocket, line);
if (!halves) kept.push(pocket);
else {
kept.push(...halves.filter((half) => half.foes.length));
freed.push(...halves.filter((half) => !half.foes.length).map((half) => half.shape));
}
}
return { kept, freed };
}
function cutAll(pockets, lines) {
const freed = [];
let kept = pockets;
for (const line of lines) {
const cut = cutPockets(kept, line);
kept = cut.kept;
freed.push(...cut.freed);
}
return { kept, freed };
}
function claim(room, { shape, slide, burst }) {
const part = { shape, slide, born: room.time, share: areaOf(shape) / room.total, burst };
room.claimed.push(part);
return part;
}
Object.assign($out, { SLIVER });
},
'src/core/room/spiders.js': ($out, $need, $part, $here) => {
Object.assign($out, { spiderPlace, returnPlace, moveSpiders, bitersAt, squashSpiders });
const { farPoint, holds, rimPoint, rimPosition } = $need('src/core/geometry.js');
const { hurt } = $need('src/core/room/hurt.js');
const { RULES } = $need('src/core/room/rules.js');
const TURN_AGAIN = 0.42;
const FLEE_PART = 0.45;
const PUSH_OFF = 0.15;
const BESIDE_TWIN = 1.8;
const BACK = { half: 0.5, stride: 0.5, hero: 4 };
const TIE = 1e-6;
const STAY = 0.65;
const wrap = (along, length) => ((along % length) + length) % length;
function wayRound({ length }, from, to) {
const ahead = wrap(to - from, length);
return ahead > length / 2 + TIE ? ahead - length : ahead;
}
function spiderPlace(rim, hero, twin) {
const across = rimPosition(rim, farPoint(rim.shape, hero));
if (!twin) return across;
const other = rimPosition(rim, twin);
const beside = wayRound(rim, other, across);
if (Math.abs(beside) >= BESIDE_TWIN) return across;
return wrap(other + (beside < -TIE ? -BESIDE_TWIN : BESIDE_TWIN), rim.length);
}
const isOpenAt = ({ rim, pockets }, along) => pockets.some(({ shape }) => holds(shape, rimPoint(rim, along)));
const isClearOf = (rim, body, { along, gap }) => !body || Math.abs(wayRound(rim, rimPosition(rim, [body.x, body.y]), along)) >= gap;
function returnPlace(room) {
const { rim, hero, twin } = room;
const across = spiderPlace(rim, [hero.x, hero.y], twin && [twin.x, twin.y]);
const isFit = (along) => [-BACK.half, BACK.half].every((side) => isOpenAt(room, along + side))
&& isClearOf(rim, hero, { along, gap: BACK.hero }) && isClearOf(rim, twin, { along, gap: BESIDE_TWIN - TIE });
for (let step = 0; step < rim.length / 2; step += BACK.stride) {
const found = [across + step, across - step].find(isFit);
if (found !== undefined) return wrap(found, rim.length);
}
return across;
}
function comeBack(room, spider, seconds) {
spider.away -= seconds;
if (spider.away > 0) return;
spider.squashed = false;
spider.at = returnPlace(room);
const [left, top] = rimPoint(room.rim, spider.at);
room.events.push({ type: 'spider', x: left, y: top });
}
function hide({ rim, events }, spider) {
Object.assign(spider, { away: RULES.rest, fleeing: 0, pace: 0 });
const [left, top] = rimPoint(rim, spider.at);
events.push({ type: 'hide', x: left, y: top });
}
function runOff(room, spider, seconds) {
const from = spider.pace;
spider.pace = Math.min(RULES.flee, from + (RULES.flee / PUSH_OFF) * seconds);
spider.fleeing -= seconds;
spider.at = wrap(spider.at + (spider.turn * (from + spider.pace) * seconds) / 2, room.rim.length);
if (spider.fleeing <= 0) hide(room, spider);
}
function bite(room, spider, way) {
const [at, up] = rimPoint(room.rim, spider.at);
spider.turn = -way;
spider.pace = 0;
spider.fleeing = (room.rim.length * FLEE_PART) / RULES.flee + PUSH_OFF / 2;
hurt(room, { x: at, y: up, by: 'spider', who: 'hero' });
}
function chase(room, spider, seconds) {
const { length } = room.rim;
const ahead = wayRound(room.rim, spider.at, rimPosition(room.rim, [room.hero.x, room.hero.y]));
spider.gap = Math.abs(ahead);
const way = ahead >= 0 ? 1 : -1;
if (spider.gap < length * TURN_AGAIN || spider.turn === undefined) spider.turn = way;
if (!room.dash && room.grace <= 0 && spider.gap < RULES.spiderReach) {
bite(room, spider, way);
return;
}
const stride = room.grace > 0 ? 0 : spider.speed * seconds;
spider.at = wrap(spider.at + spider.turn * stride, length);
}
function moveSpiders(room, seconds) {
for (const spider of room.spiders) {
if (spider.away > 0) comeBack(room, spider, seconds);
else if (spider.fleeing > 0) runOff(room, spider, seconds);
else chase(room, spider, seconds);
if (room.over) return;
}
}
const isOn = ({ rim }, spider, shapes) => shapes.some((shape) => holds(shape, rimPoint(rim, spider.at)));
const canCutAway = (room, spider) => isOpenAt(room, spider.at);
function bitersAt({ rim, spiders }, place) {
const landing = rimPosition(rim, place);
return spiders.filter((spider) => {
const isOut = !(spider.away > 0 || spider.fleeing > 0);
return isOut && Math.abs(wayRound(rim, spider.at, landing)) < RULES.spiderReach + spider.speed * STAY;
});
}
function squashSpiders(room, parts) {
const shapes = parts.map(({ shape }) => shape);
for (const spider of room.spiders) {
if (spider.away > 0 || !isOn(room, spider, shapes)) continue;
Object.assign(spider, { away: RULES.back, fleeing: 0, pace: 0, squashed: true });
const [left, top] = rimPoint(room.rim, spider.at);
room.events.push({ type: 'squash', x: left, y: top });
}
}
Object.assign($out, { isOn, canCutAway });
},
'src/core/room/hurt.js': ($out, $need, $part, $here) => {
Object.assign($out, { hurt });
const { spend } = $need('src/core/room/powers.js');
const { RULES } = $need('src/core/room/rules.js');
function hurt(room, blow) {
const { free = false } = room.spec;
const guarded = !free && room.charge > 0 && room.power.guards(room, blow);
const saved = free || guarded;
if (guarded) spend(room, blow);
if (!saved) room.hearts -= 1;
room.chain = 0;
room.grace = RULES.grace;
room.events.push({ type: 'hit', ...blow, saved, free, paths: room.dash?.paths ?? null });
room.dash = null;
room.landed = room.time;
room.queued = null;
if (room.hearts <= 0) {
room.over = 'lost';
room.events.push({ type: 'lost' });
}
}
},
'src/core/random.js': ($out, $need, $part, $here) => {
Object.assign($out, { seeded, hashText });
const STEP = 0x6D2B79F5;
const FIRST_SHIFT = 15;
const SECOND_SHIFT = 7;
const LAST_SHIFT = 14;
const SECOND_MIX = 61;
const RANGE = 4294967296;
const HASH_START = 2166136261;
const HASH_PRIME = 16777619;
function seeded(seed) {
let state = seed;
return () => {
state |= 0;
state = (state + STEP) | 0;
let mixed = Math.imul(state ^ (state >>> FIRST_SHIFT), 1 | state);
mixed = (mixed + Math.imul(mixed ^ (mixed >>> SECOND_SHIFT), SECOND_MIX | mixed)) ^ mixed;
return ((mixed ^ (mixed >>> LAST_SHIFT)) >>> 0) / RANGE;
};
}
function hashText(text) {
let hash = HASH_START;
for (const letter of text) {
hash ^= letter.charCodeAt(0);
hash = Math.imul(hash, HASH_PRIME);
}
return hash >>> 0;
}
},
'src/core/levels/tables.js': ($out, $need, $part, $here) => {
const { ARCHIVE } = $need('src/core/levels/tables/archive.js');
const { HARBOUR } = $need('src/core/levels/tables/harbour.js');
const { NARROWS } = $need('src/core/levels/tables/narrows.js');
const { NIGHT_LINE } = $need('src/core/levels/tables/night-line.js');
const { STEPWELL } = $need('src/core/levels/tables/stepwell.js');
({ KERNEL_LAYERS: $out.KERNEL_LAYERS } = $need('src/core/levels/tables/kernel.js'));
const NODES = [...ARCHIVE, ...NARROWS, ...HARBOUR, ...STEPWELL, ...NIGHT_LINE];
Object.assign($out, { NODES });
},
'src/core/levels/tables/kernel.js': ($out, $need, $part, $here) => {
const { BAND, DARK, guarded } = $need('src/core/levels/tables/flags.js');
const KERNEL_LAYERS = [
{ shape: '*', foes: '#aabb', late: 'cc', speed: 2.6, seed: 4, need: 0.13, ...guarded('guard-keeper', 0, { signs: 'bac' }) },
{ shape: 'hex', foes: '#...', speed: 2.5, seed: 2, need: 0.09, ...guarded('guard-jaws', 1) },
{ shape: 'oct', foes: '#.', late: '4321', speed: 2.5, seed: 2, ...guarded('guard-tower', 2) },
{ shape: 'house', foes: '#..', speed: 2.4, seed: 4, need: 0.16, ...DARK, ...guarded('guard-moth', 2) },
{ shape: 'round', foes: '#12..', speed: 3.4, seed: 4, need: 0.08, ...BAND, ...guarded('guard-train', 2, { cars: 4, width: 2.6 }) },
];
Object.assign($out, { KERNEL_LAYERS });
},
'src/core/levels/tables/flags.js': ($out, $need, $part, $here) => {
const TWIN = { twin: true };
const DARK = { dark: true };
const BAND = { band: true };
const SPIDER = { spider: true };
const DRAWERS = { twist: 'drawers' };
const GATES = { twist: 'gates' };
const CRANE = { twist: 'crane' };
const HALVE = { ...DARK, twist: 'halve' };
const WINDOW = { ...BAND, twist: 'window' };
const STRIKES = [
{ first: 5.5, every: 6, warn: 1.7 }, { first: 3.5, every: 5.5, warn: 1.5 }, { first: 3.5, every: 5, warn: 1.35 },
];
const guarded = (twist, phase, plan) => ({ twist, plan: { ...plan, strike: STRIKES[phase] } });
Object.assign($out, { TWIN, DARK, BAND, SPIDER, DRAWERS, GATES, CRANE, HALVE, WINDOW, guarded });
},
'src/core/levels/tables/stepwell.js': ($out, $need, $part, $here) => {
const { DARK, HALVE, SPIDER, TWIN, guarded } = $need('src/core/levels/tables/flags.js');
const STEPWELL = [
{
id: 'lc704', sector: 3, from: ['lc84'],
layers: [
{ shape: '*', foes: '..', speed: 2.6, seed: 2, ...HALVE },
{ shape: 'hex', foes: 'aaa.', speed: 2.4, seed: 12, ...HALVE },
],
},
{
id: 'lc35', sector: 3, from: ['lc704'],
layers: [
{ shape: '*', foes: '...', speed: 2.4, seed: 4, ...HALVE },
{ shape: 'trap', foes: '....', speed: 2.6, seed: 5, ...HALVE },
{ shape: 'oct', foes: 'aaa..', speed: 2.3, seed: 14, ...HALVE },
],
},
{
id: 'lc74', sector: 3, from: ['lc704'],
layers: [
{ shape: '*', foes: 'aa.', speed: 2.42, seed: 6, ...HALVE, ...SPIDER },
{ shape: 'box', foes: '....', speed: 2.5, seed: 0, ...HALVE },
{ shape: 'round', foes: 'aaabbb', speed: 2.26, seed: 13, ...HALVE },
],
},
{
id: 'lc153', sector: 3, from: ['lc35', 'lc74'],
layers: [
{ shape: '*', foes: '....', speed: 2.33, seed: 3, need: 0.1, ...HALVE, ...TWIN },
{ shape: 'kite', foes: 'aaa.', speed: 2.6, seed: 3, ...HALVE, ...SPIDER },
{ shape: 'gem', foes: '12.', speed: 2.5, seed: 14, ...HALVE },
],
},
{
id: 'lc875', sector: 3, from: ['lc153', 'lc35'],
layers: [
{ shape: '*', foes: '#.', speed: 2.3, seed: 4, need: 0.13, ...DARK, ...guarded('moth', 0) },
{ shape: 'flat', foes: '#..', speed: 2.2, seed: 6, need: 0.16, ...DARK, ...guarded('moth', 1) },
{ shape: 'round', foes: '#..', speed: 2.4, seed: 2, need: 0.12, ...DARK, ...guarded('moth', 2) },
],
},
];
Object.assign($out, { STEPWELL });
},
'src/core/levels/tables/night-line.js': ($out, $need, $part, $here) => {
const { BAND, SPIDER, WINDOW, guarded } = $need('src/core/levels/tables/flags.js');
const NIGHT_LINE = [
{
id: 'lc121', sector: 4, from: ['lc875'],
layers: [
{ shape: '*', foes: '.....', speed: 3.6, seed: 0, need: 0.1, ...WINDOW },
{ shape: 'hex', foes: '12....', speed: 3.5, seed: 1, need: 0.1, ...WINDOW },
],
},
{
id: 'lc219', sector: 4, from: ['lc121'],
layers: [
{ shape: '*', foes: '......', speed: 3.7, seed: 0, need: 0.08, ...WINDOW },
{ shape: 'oct', foes: '12aaa..', speed: 3.35, seed: 0, need: 0.08, ...WINDOW },
{ shape: 'house', foes: '12....', speed: 3.35, seed: 7, need: 0.08, ...WINDOW },
],
},
{
id: 'lc3', sector: 4, from: ['lc121'],
layers: [
{ shape: '*', foes: '12....', speed: 3.6, seed: 4, need: 0.08, ...WINDOW, ...SPIDER },
{ shape: 'penta', foes: '12....', speed: 3.6, seed: 6, need: 0.08, ...WINDOW },
{ shape: 'trap', foes: '12aa...', speed: 3.35, seed: 4, need: 0.08, ...WINDOW },
],
},
{
id: 'lc424', sector: 4, from: ['lc219', 'lc3'],
layers: [
{ shape: '*', foes: '12aaa...', speed: 3.6, seed: 2, need: 0.08, ...WINDOW },
{ shape: 'flat', foes: '123....', speed: 3.1, seed: 5, need: 0.085, ...WINDOW, ...SPIDER },
{ shape: 'round', foes: '12aaa...', speed: 3.26, seed: 5, need: 0.08, ...WINDOW },
],
},
{
id: 'lc567', sector: 4, from: ['lc424'],
layers: [
{ shape: '*', foes: '#...', speed: 3.6, seed: 1, need: 0.1, ...BAND, ...guarded('train', 0, { cars: 3, width: 2.8 }) },
{ shape: 'gem', foes: '#12..', speed: 3.6, seed: 1, need: 0.08, ...BAND, ...guarded('train', 1, { cars: 4, width: 2.6 }) },
{ shape: 'box', foes: '#12..', speed: 3.5, seed: 2, need: 0.08, ...BAND, ...guarded('train', 2, { cars: 4, width: 2.6 }) },
],
},
];
Object.assign($out, { NIGHT_LINE });
},
'src/core/levels/tables/narrows.js': ($out, $need, $part, $here) => {
const { GATES, SPIDER, TWIN, guarded } = $need('src/core/levels/tables/flags.js');
const NARROWS = [
{
id: 'lc125', sector: 1, from: ['lc347', 'lc128'],
layers: [
{ shape: '*', foes: '...', speed: 2.7, seed: 0, need: 0.16, ...GATES },
{ shape: 'hex', foes: '....', speed: 2.7, seed: 2, ...GATES },
],
},
{
id: 'lc167', sector: 1, from: ['lc125'],
layers: [
{ shape: '*', foes: '....', speed: 2.8, seed: 2, ...TWIN },
{ shape: 'box', foes: '.....', speed: 2.8, seed: 0, ...TWIN },
{ shape: 'gem', foes: 'aabb..', speed: 2.7, seed: 9, ...TWIN },
],
},
{
id: 'lc680', sector: 1, from: ['lc125'],
layers: [
{ shape: '*', foes: '...', speed: 2.9, seed: 9, ...TWIN, ...SPIDER },
{ shape: 'flat', foes: '.....', speed: 2.23, seed: 2, ...TWIN },
{ shape: 'oct', foes: 'aabbcc', speed: 2.7, seed: 2, ...TWIN },
],
},
{
id: 'lc11', sector: 1, from: ['lc167', 'lc680'],
layers: [
{ shape: '*', foes: '....', speed: 2.7, seed: 1, ...GATES, ...SPIDER },
{ shape: 'hex', foes: 'aa...', speed: 2.42, seed: 6, ...GATES },
{ shape: 'hept', foes: '......', speed: 2.23, seed: 0, ...GATES },
],
},
{
id: 'lc42', sector: 1, from: ['lc11', 'lc167'],
layers: [
{ shape: '*', foes: '#..', speed: 2.6, seed: 3, need: 0.1, ...guarded('jaws', 0) },
{ shape: 'oct', foes: '#...', speed: 2.5, seed: 1, need: 0.09, ...guarded('jaws', 1) },
{ shape: 'box', foes: '#aaa..', speed: 2.8, seed: 2, need: 0.09, ...guarded('jaws', 2) },
],
},
];
Object.assign($out, { NARROWS });
},
'src/core/levels/tables/harbour.js': ($out, $need, $part, $here) => {
const { CRANE, SPIDER, guarded } = $need('src/core/levels/tables/flags.js');
const LAST_NEED = 0.21;
const HARBOUR = [
{
id: 'lc20', sector: 2, from: ['lc42'],
layers: [
{ shape: '*', foes: '123', speed: 2.6, seed: 0 },
{ shape: 'penta', foes: '4.', late: '321', speed: 2.7, seed: 2, ...CRANE },
],
},
{
id: 'lc682', sector: 2, from: ['lc20'],
layers: [
{ shape: '*', foes: '54.', late: '321', speed: 2.8, seed: 1, ...CRANE },
{ shape: 'oct', foes: '4aaa', late: '321', speed: 2.6, seed: 5, ...CRANE, ...SPIDER },
],
},
{
id: 'lc739', sector: 2, from: ['lc20'],
layers: [
{ shape: '*', foes: '6.', late: '54321', speed: 2.6, seed: 2, need: 0.15, ...CRANE },
{ shape: 'kite', foes: '5aa', late: '4321', speed: 2.5, seed: 2, need: 0.15, ...CRANE },
],
},
{
id: 'lc84', sector: 2, from: ['lc682', 'lc739'],
layers: [
{ shape: '*', foes: '#', late: '4321', speed: 2.8, seed: 2, need: LAST_NEED, ...guarded('tower', 0) },
{ shape: 'oct', foes: '#.', late: '54321', speed: 2.5, seed: 3, need: LAST_NEED, ...guarded('tower', 1) },
{ shape: 'flat', foes: '#.', late: '654321', speed: 2.4, seed: 1, need: LAST_NEED, ...guarded('tower', 2) },
],
},
];
Object.assign($out, { HARBOUR });
},
'src/core/levels/tables/archive.js': ($out, $need, $part, $here) => {
const { DRAWERS, SPIDER, guarded } = $need('src/core/levels/tables/flags.js');
const ARCHIVE = [
{
id: 'lc217', sector: 0, from: [],
layers: [
{ shape: '*', foes: '.', speed: 2.4, seed: 0, need: 0.19, free: true },
{ shape: 'penta', foes: '..', speed: 2.7, seed: 2, need: 0.18 },
],
},
{
id: 'lc1', sector: 0, from: ['lc217'],
layers: [
{ shape: '*', foes: 'aaa', speed: 2.6, seed: 0, ...DRAWERS },
{ shape: 'box', foes: 'aaabb', speed: 2.7, seed: 2, ...DRAWERS },
],
},
{
id: 'lc242', sector: 0, from: ['lc217'],
layers: [
{ shape: '*', foes: '..', speed: 2.7, seed: 1, ...SPIDER },
{ shape: 'oct', foes: 'aaabb', speed: 2.6, seed: 6, ...DRAWERS, ...SPIDER },
],
},
{
id: 'lc128', sector: 0, from: ['lc1', 'lc242'],
layers: [
{ shape: '*', foes: 'aaab', speed: 2.8, seed: 3, ...DRAWERS },
{ shape: 'hex', foes: 'aaabbb', speed: 2.4, seed: 1, need: 0.11, ...DRAWERS, ...SPIDER },
],
},
{
id: 'lc347', sector: 0, from: ['lc128'],
layers: [
{ shape: '*', foes: '#aabb', speed: 2.6, seed: 4, need: 0.16, ...guarded('keeper', 0, { signs: 'ba' }) },
{ shape: 'kite', foes: '#aabb', late: 'cc', speed: 2.3, seed: 5, need: 0.17, ...guarded('keeper', 1, { signs: 'bac' }) },
{ shape: 'hept', foes: '#aabb', late: 'ccdd', speed: 2.4, seed: 3, need: 0.16, ...guarded('keeper', 2, { signs: 'bacd' }) },
],
},
];
Object.assign($out, { ARCHIVE });
},
'src/core/levels/shapes.js': ($out, $need, $part, $here) => {
const { box, ngon } = $need('src/core/geometry.js');
const TOP = -Math.PI / 2;
const HALL = { width: 10.6, height: 12 };
const POLYGONS = {
hex: { sides: 6, rx: 6, ry: 6.7 },
flat: { sides: 6, rx: 6.2, ry: 6.8, turn: 0 },
oct: { sides: 8, rx: 6.2, ry: 7, halfStep: true },
gem: { sides: 4, rx: 6.6, ry: 7.6 },
round: { sides: 16, rx: 6, ry: 6.6 },
penta: { sides: 5, rx: 6.3, ry: 6.9 },
hept: { sides: 7, rx: 6.2, ry: 6.8 },
};
const DRAWN = {
trap: [{ x: -3.2, y: -6.2 }, { x: 3.2, y: -6.2 }, { x: 6.1, y: 6.2 }, { x: -6.1, y: 6.2 }],
house: [{ x: 0, y: -7 }, { x: 5.6, y: -2.6 }, { x: 5.6, y: 6 }, { x: -5.6, y: 6 }, { x: -5.6, y: -2.6 }],
kite: [{ x: 0, y: -7.2 }, { x: 6, y: -1.4 }, { x: 0, y: 6.8 }, { x: -6, y: -1.4 }],
};
function polygon({ sides, rx, ry, turn = TOP, halfStep = false }) {
return ngon(sides, [rx, ry], halfStep ? turn + Math.PI / sides : turn);
}
const eachOf = (table, shapeOf) => Object.fromEntries(Object.entries(table).map(([name, row]) => [name, shapeOf(row)]));
const SHAPES = {
box: box(HALL.width, HALL.height),
...eachOf(POLYGONS, polygon),
...eachOf(DRAWN, (corners) => corners.map(({ x, y }) => [x, y])),
};
Object.assign($out, { SHAPES });
},
'src/core/board.js': ($out, $need, $part, $here) => {
Object.assign($out, { sharedWall, pieceAt });
const { areaOf, distance, edgesOf, halfOf, holds, sideOf } = $need('src/core/geometry.js');
const BOARD_FRAME = { x: 0, y: 0, k: 1 };
const OUTLINE = { width: 5.1, height: 7, cut: 1.5 };
function outlineOf({ width, height, cut }) {
return [
[-width + cut, -height], [width - cut, -height], [width, -height + cut], [width, height - cut],
[width - cut, height], [-width + cut, height], [-width, height - cut], [-width, -height + cut],
];
}
const BOARD = outlineOf(OUTLINE);
const SECTOR_COUNT = 5;
const SECTOR_ARC = 72;
const FIRST_ARC = -12;
const RING = { x: 4.1, y: 5.8 };
const NORTH = 90;
const HALF_TURN = 180;
const OUTER = 0.98;
const INNER = 0.55;
const WEDGE = [
{ turn: 12, ring: OUTER }, { turn: 36, ring: OUTER }, { turn: 18, ring: INNER }, { turn: 54, ring: INNER },
{ turn: 60, ring: OUTER },
];
const SHORT_WEDGE = [
{ turn: 12, ring: OUTER }, { turn: 36, ring: OUTER }, { turn: 36, ring: INNER }, { turn: 60, ring: OUTER },
];
const SHORT_SECTOR = 2;
const KERNEL_PIECE = 24;
const KERNEL_WEIGHT = { first: 2.2, settled: 2.6 };
const ROUNDS = 9;
const CORNERS = 3;
const HALF_WAY = 0.5;
const CENTROID_PARTS = 3;
const kernelSeed = (weight) => ({ at: [0, 0], weight });
function seedAt(degrees, ring) {
const angle = ((NORTH + degrees) * Math.PI) / HALF_TURN;
return { at: [Math.cos(angle) * RING.x * ring, Math.sin(angle) * RING.y * ring], weight: 0 };
}
function wedgeSeeds(sector) {
const first = sector * SECTOR_ARC + FIRST_ARC;
const spots = sector === SHORT_SECTOR ? SHORT_WEDGE : WEDGE;
return spots.map(({ turn, ring }) => seedAt(first + turn, ring));
}
function firstSeeds() {
const rooms = Array.from({ length: SECTOR_COUNT }, (_, sector) => wedgeSeeds(sector));
return [...rooms.flat(), kernelSeed(KERNEL_WEIGHT.first)];
}
function clipped(cell, seed, other) {
const [dx, dy] = [other.at[0] - seed.at[0], other.at[1] - seed.at[1]];
const length = Math.hypot(dx, dy);
const part = HALF_WAY + (seed.weight - other.weight) / (2 * length * length);
const from = [seed.at[0] + dx * part, seed.at[1] + dy * part];
const line = { from, to: [from[0] - dy, from[1] + dx] };
return halfOf(cell, line, sideOf(line, seed.at) > 0 ? 1 : -1);
}
function cellOf(seed, seeds) {
let cell = BOARD;
for (const other of seeds) {
if (other === seed) continue;
cell = clipped(cell, seed, other);
if (cell.length < CORNERS) break;
}
return cell;
}
const cellsOf = (seeds) => seeds.map((seed) => cellOf(seed, seeds));
function centroidOf(shape) {
let [twice, sumX, sumY] = [0, 0, 0];
for (const [from, to] of edgesOf(shape)) {
const cross = from[0] * to[1] - to[0] * from[1];
twice += cross;
sumX += (from[0] + to[0]) * cross;
sumY += (from[1] + to[1]) * cross;
}
return [sumX / (CENTROID_PARTS * twice), sumY / (CENTROID_PARTS * twice)];
}
function settledSeeds() {
let seeds = firstSeeds();
for (let i = 0; i < ROUNDS; i += 1) {
seeds = cellsOf(seeds).map((cell, j) => (
j === KERNEL_PIECE ? kernelSeed(KERNEL_WEIGHT.settled) : { at: centroidOf(cell), weight: 0 }
));
}
return seeds;
}
const PIECES = cellsOf(settledSeeds());
const ROOM_SIZE = 6.5;
function placeOf(piece) {
const [midX, midY] = centroidOf(piece);
const k = Math.sqrt(areaOf(piece) / Math.PI) / ROOM_SIZE;
return { x: midX, y: midY, k, shape: piece.map(([px, py]) => [(px - midX) / k, (py - midY) / k]) };
}
const PLACES = PIECES.map(placeOf);
const SAME_CORNER = 0.02;
const meets = (first, second) => distance(first, second) < SAME_CORNER;
function sharedWall(first, second) {
const others = edgesOf(PIECES[second]);
const touches = ([from, to]) => others.some(([start, end]) => (
(meets(from, end) && meets(to, start)) || (meets(from, start) && meets(to, end))
));
return edgesOf(PIECES[first]).find(touches) ?? null;
}
function pieceAt(point) {
return PIECES.findIndex((piece) => holds(piece, point));
}
Object.assign($out, { BOARD_FRAME, BOARD, PIECES, PLACES });
},
'src/view/scene.js': ($out, $need, $part, $here) => {
Object.assign($out, { createScene });
const { BOARD_FRAME } = $need('src/core/board.js');
const { smooth } = $need('src/view/cast/springs.js');
const { wordsFor } = $need('src/view/device.js');
const { COLOURS } = $need('src/view/palette.js');
const { createRoomView } = $need('src/view/room-view.js');
const { powerCardOf } = $need('src/view/room/power-views.js');
const { createGroup } = $need('src/view/scene/board-blend.js');
const { createBoard } = $need('src/view/scene/board.js');
const { hearEvent } = $need('src/view/scene/hear.js');
const { createHud } = $need('src/view/scene/hud.js');
const { darken, dimBoard, drawLayers, drawStage } = $need('src/view/scene/layers.js');
const { createLegend } = $need('src/view/scene/legend.js');
const { boxOf } = $need('src/view/scene/pen.js');
const { boardViewOf, cameraOf, createSafeAreas, passedOf, restOf } = $need('src/view/scene/screen.js');
const { createWords, drawGhostLine } = $need('src/view/scene/words.js');
const BOARD_OUT = 3;
function step(scene, seconds, state) {
const simulated = scene.kit.effects.step(seconds);
scene.view.step(simulated, state);
scene.board.step(seconds, state);
scene.hud.step(seconds, state);
scene.legend.step(seconds, state);
scene.card()?.step(seconds, state);
scene.time += seconds;
scene.kernel.age += seconds;
if (scene.refused) scene.refused.age += seconds;
if (state.flight) scene.flight = state.flight;
scene.rest = state.mode === 'lock' ? scene.rest + seconds : 0;
return simulated;
}
function edgesOf(scene) {
const safe = scene.safe();
const { width, height } = scene.kit.stage.size;
const [left, right] = [safe.left, width - safe.right];
return { left, right, top: safe.top, bottom: height - safe.bottom, middle: (left + right) / 2 };
}
function penOf(scene, state) {
const { stage, calm } = scene.kit;
return {
stage, calm, state, ctx: stage.ctx, view: scene.view, say: scene.say, effects: scene.kit.effects,
time: calm ? 0 : scene.time, refused: scene.refused, kernel: scene.kernel, group: scene.group,
...boardViewOf(scene), passed: (outer, inner) => passedOf(scene, outer, inner), edges: edgesOf(scene), roomBox: null,
restOf: (layer) => restOf(scene, layer), lightOf: (id) => scene.board.lightOf(id, state),
};
}
function clear({ stage, ctx }) {
stage.usePixels();
if (stage.world) {
ctx.clearRect(0, 0, stage.size.width, stage.size.height);
return;
}
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(0, 0, stage.size.width, stage.size.height);
}
function isSecret({ newcomer, run, flight }) {
return newcomer && Boolean(run) && ![flight?.from.view, flight?.to.view].includes('board');
}
function showsBoard({ stage, state, passed }) {
if (isSecret(state)) return false;
if (!state.run) return true;
if (stage.world && passed(null, state.run.layers[0]) >= 1) return false;
return stage.camera.s * state.run.layers[0].frame.k < stage.size.width / BOARD_OUT;
}
function roomBoxOf({ stage, state }) {
if (state.mode !== 'room') return null;
const { frame, room } = state.run.layers.at(-1);
return boxOf(stage, frame, room.shape);
}
function settled(state) {
const { flight } = state;
const { elapsed, seconds } = flight;
const dark = 1 - smooth(elapsed / seconds);
return Object.create(state, { flight: { value: { ...flight, elapsed: seconds, dark } } });
}
function paintBoard(scene, pen) {
pen.showsBoard = showsBoard(pen);
if (!pen.showsBoard) return;
pen.stage.useFrame(BOARD_FRAME);
pen.solved = scene.board.solvedIn(pen.state);
scene.board.draw(pen);
dimBoard(pen);
}
function paintVeil(pen) {
const { veil } = pen.stage;
if (veil === 1) return;
darken(pen, 1 - veil);
drawStage(pen);
}
function paintFrame(scene, state) {
const { stage, effects } = scene.kit;
stage.camera = cameraOf(scene, state);
stage.shift = effects.shift();
const pen = penOf(scene, state);
clear(pen);
paintBoard(scene, pen);
drawLayers(pen);
if (state.mode !== 'room') effects.draw(stage);
effects.drawWords(stage);
pen.roomBox = roomBoxOf(pen);
drawGhostLine(pen);
scene.legend.draw(pen);
scene.words.draw(pen);
effects.drawLight(stage);
paintVeil(pen);
darken(pen, state.flight?.dark ?? 0);
stage.usePixels();
scene.hud.draw(pen);
scene.card()?.draw(pen);
stage.world?.draw(pen);
}
function draw(scene, state) {
paintFrame(scene, scene.kit.calm && state.flight ? settled(state) : state);
}
function createScene(kit) {
const scene = {
kit, view: createRoomView(kit), safe: createSafeAreas(kit), board: createBoard(kit.calm), hud: createHud(kit.calm),
legend: createLegend(kit.calm), card: powerCardOf(kit), say: wordsFor(kit.win),
group: createGroup(kit), words: createWords(kit.calm),
time: 0, flight: null, rest: 0, cleared: null, refused: null, kernel: { hidden: false, age: Infinity },
};
return {
step: (seconds, state) => step(scene, seconds, state),
animate: scene.view.animate,
stepWords: scene.words.step,
hear: (event, state) => hearEvent(scene, event, state),
draw: (state) => draw(scene, state),
bodiesOf: scene.view.bodiesOf,
pointAt: (pixel, state) => kit.stage.pointIn(state.inputFrame, pixel),
};
}
},
'src/view/scene/words.js': ($out, $need, $part, $here) => {
Object.assign($out, { createWords, drawGhostLine });
const { hold, smooth } = $need('src/view/cast/springs.js');
const { BUTTON_ROW, isWide, wordScale } = $need('src/view/layout.js');
const { COLOURS } = $need('src/view/palette.js');
const { offBody } = $need('src/view/room/aim.js');
const { hintOf } = $need('src/view/scene/hint.js');
const { TURN, drawLarge, line, segment, write } = $need('src/view/scene/pen.js');
const { brimOf, fitted, paintBacking, wrapped } = $need('src/view/scene/rows.js');
const SOFT = { comes: 0.1, goes: 0.05 };
const BANNER = { gap: 10, near: 4, pad: 12, rim: 8, edge: 10 };
const TITLE = { size: 30, high: 30 };
const LINE = { size: 24, high: 28 };
const GHOST = { rate: 0.55, run: 1.6, alpha: 0.85, fade: 0.6, width: 3, dash: 9, space: 8 };
const RING = { radius: 8, from: 0.55, grow: 70, alpha: 0.9, fade: 2 };
function placeBeside(pen) {
const { edges, roomBox } = pen;
const right = roomBox.left - brimOf(pen, 'beside') - BANNER.gap;
const middle = (roomBox.top + roomBox.bottom) / 2;
return {
align: 'left', room: right - edges.left - BANNER.edge - 2 * BANNER.pad, ground: Infinity,
boxAt: (wide, high) => [right - wide, middle - high / 2],
};
}
function placeBelow(pen) {
const { scale, edges, roomBox } = pen;
const top = roomBox.bottom + brimOf(pen, 'below') + BANNER.near;
const bottom = edges.bottom - BUTTON_ROW / scale - BANNER.near;
return {
align: 'center', room: edges.right - edges.left - 2 * (BANNER.edge + BANNER.pad), ground: bottom - top,
boxAt: (wide, high) => [edges.middle - wide / 2, Math.min(top, bottom - high)],
};
}
const sentencesOf = (text) => text.replaceAll('. ', '.\n').split('\n');
const MANY = 4;
const SMALL = 0.8;
function columnOf(ctx, texts, { size, room }) {
const rowsAt = (part) => texts.flatMap((text) => wrapped(ctx, text, { size: size * part, room }));
const rows = rowsAt(1);
return rows.length > MANY ? { rows: rowsAt(SMALL), part: SMALL } : { rows, part: 1 };
}
function rowsOf(ctx, texts, { colour, look: { size, high }, place: { align, room } }) {
const { rows, part } = align === 'left' ? columnOf(ctx, texts, { size, room }) : { rows: texts, part: 1 };
return rows.map((row) => ({ row, colour, high: high * part, ...fitted(ctx, row, { size: size * part, room }) }));
}
const highOf = (rows) => rows.reduce((sum, row) => sum + row.high, 2 * BANNER.rim);
function bannerRows({ ctx, say, state: { banner } }, place) {
const title = rowsOf(ctx, [say(banner.title)], { colour: COLOURS[banner.colour], look: TITLE, place });
const linesOf = (texts) => [...title, ...rowsOf(ctx, texts, { colour: COLOURS.ink, look: LINE, place })];
const rows = linesOf(sentencesOf(say(banner.line)));
return highOf(rows) > place.ground ? linesOf([say(banner.line)]) : rows;
}
function writeRows(ctx, rows, { across, top, align }) {
let next = top + BANNER.rim;
for (const { row, colour, high, size } of rows) {
write(ctx, row, { at: [across, next + high / 2], size, colour, align });
next += high;
}
}
function bannerOf(pen) {
const { ctx, state: { banner }, roomBox } = pen;
if (!banner || !roomBox) return null;
const place = isWide(pen.stage.size) ? placeBeside(pen) : placeBelow(pen);
const rows = bannerRows(pen, place);
const wide = Math.max(...rows.map((row) => row.width)) + 2 * BANNER.pad;
const high = highOf(rows);
const [left, top] = place.boxAt(wide, high);
const isBelow = place.align === 'center';
const paint = (shown) => {
ctx.globalAlpha = shown;
paintBacking(ctx, [left, top, wide, high]);
writeRows(ctx, rows, { across: left + (isBelow ? wide / 2 : BANNER.pad), top, align: place.align });
};
return { text: `${banner.title} ${banner.line}`, paint, bottom: isBelow ? top + high : 0 };
}
function isWanted(place, words, calm) {
if (!words) return false;
const same = words.text === place.text;
return words.paint ? calm || place.shown <= 0 || same : same;
}
function createPlace(calm) {
const place = { text: null, paint: null, wanted: false, shown: 0 };
return {
isFree: () => calm || place.shown <= 0,
step(seconds) {
const change = place.wanted ? seconds / SOFT.comes : -seconds / SOFT.goes;
place.shown = hold(place.shown + change, 0, 1);
},
draw(ctx, words) {
place.wanted = isWanted(place, words, calm);
if (place.wanted) Object.assign(place, { text: words.text, paint: words.paint ?? place.paint });
if (calm) place.shown = place.wanted ? 1 : 0;
if (place.wanted || place.shown > 0) place.paint(smooth(place.shown));
ctx.globalAlpha = 1;
},
};
}
function createWords(calm) {
const [banner, hint] = [createPlace(calm), createPlace(calm)];
let bottom = 0;
const drawBoth = (pen) => {
const words = bannerOf(pen);
const next = words?.bottom ?? 0;
const isSettled = Boolean(next) === Boolean(bottom) || (banner.isFree() && hint.isFree());
if (isSettled) bottom = next;
banner.draw(pen.ctx, isSettled ? words : null);
hint.draw(pen.ctx, isSettled && !pen.stage.world?.speaks() ? hintOf(pen, bottom) : null);
};
return {
step(seconds) {
banner.step(seconds);
hint.step(seconds);
},
draw: (pen) => drawLarge(pen, drawBoth),
};
}
function ghostPhase({ time, calm }) {
const phase = (time * GHOST.rate) % 1;
return calm ? { reach: 1, alpha: GHOST.alpha, late: 0 } : {
reach: Math.min(1, phase * GHOST.run),
alpha: GHOST.alpha * (1 - phase * GHOST.fade),
late: Math.max(0, phase - RING.from),
};
}
function drawGhostLine(pen) {
const { ctx, state, stage } = pen;
if (!state.ghost || state.aim || state.mode !== 'room') return;
const { frame, room } = state.run.layers.at(-1);
const from = stage.pixelOf(frame, offBody([room.hero.x, room.hero.y], state.ghost));
const target = stage.pixelOf(frame, state.ghost);
const { reach, alpha, late } = ghostPhase(pen);
const scale = wordScale(stage.size);
const look = { colour: COLOURS.ink, width: GHOST.width * scale };
ctx.setLineDash([GHOST.dash * scale, GHOST.space * scale]);
segment(ctx, from, [from[0] + (target[0] - from[0]) * reach, from[1] + (target[1] - from[1]) * reach]);
line(ctx, { ...look, alpha });
ctx.setLineDash([]);
ctx.beginPath();
ctx.arc(target[0], target[1], (RING.radius + late * RING.grow) * scale, 0, TURN);
line(ctx, { ...look, alpha: Math.max(0, RING.alpha - late * RING.fade) });
}
},
'src/view/scene/rows.js': ($out, $need, $part, $here) => {
Object.assign($out, { fitted, wrapped, paintBacking, brimOf });
const { FONT } = $need('src/view/palette.js');
const BACKING = 'rgba(7,11,20,.8)';
const HALO = 0.85;
function fitted(ctx, text, { size, room }) {
ctx.font = `${size}px ${FONT}`;
const { width } = ctx.measureText(text);
return width > room ? { size: Math.floor((size * room) / width), width: room } : { size, width };
}
const rowsWithin = (text, letters) => text.split(' ').reduce((rows, word) => {
const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
const fits = rows.length && longer.length <= letters;
return fits ? [...rows.slice(0, -1), longer] : [...rows, word];
}, []);
function wrapped(ctx, text, { size, room }) {
ctx.font = `${size}px ${FONT}`;
let letters = Math.floor(room / ctx.measureText('0').width);
const { length } = rowsWithin(text, letters);
while (letters > 0 && rowsWithin(text, letters - 1).length === length) letters -= 1;
return rowsWithin(text, letters);
}
function paintBacking(ctx, box) {
ctx.fillStyle = BACKING;
ctx.fillRect(...box);
}
function brimOf({ stage, scale, state }, side) {
const { frame, room } = state.run.layers.at(-1);
return (Math.max(HALO, room.twist.ground[side]) * frame.k * stage.camera.s) / scale;
}
},
'src/view/palette.js': ($out, $need, $part, $here) => {
Object.assign($out, { foeColour, sectorColour });
const { POWER_NAMES } = $need('src/core/room/powers.js');
const COLOURS = {
bg: '#070b14',
ink: '#e8fff8',
teal: '#19f0c4',
blue: '#4cc2ff',
pink: '#ff4f9b',
amber: '#ffc14d',
green: '#9dff8a',
ice: '#a6e3ff',
violet: '#9b7bff',
red: '#ff3b52',
wall: '#0c1526',
edge: '#1d3350',
floor: '#0a1120',
dim: '#4a6485',
pale: '#8ea3bf',
};
const KEY_COLOURS = [COLOURS.amber, COLOURS.blue, COLOURS.pink, COLOURS.green];
function foeColour(key) {
return key === undefined ? COLOURS.red : KEY_COLOURS[key];
}
const SECTOR_COLOURS = [COLOURS.teal, COLOURS.blue, COLOURS.pink, COLOURS.amber, COLOURS.green, COLOURS.ink];
function sectorColour(sector) {
return SECTOR_COLOURS[sector];
}
const powerColour = (name) => sectorColour(POWER_NAMES.indexOf(name));
const FONT = 'VT323, ui-monospace, monospace';
Object.assign($out, { COLOURS, KEY_COLOURS, powerColour, FONT });
},
'src/view/scene/pen.js': ($out, $need, $part, $here) => {
Object.assign($out, { evenly, write, drawLarge, boxOf });
const { wordScale } = $need('src/view/layout.js');
const { FONT } = $need('src/view/palette.js');
const { wideOf } = $need('src/view/stage.js');
const { TURN, line, paint, traceCircle, traceLine, traceShape } = $need('src/view/room/trace.js');
const clamp = (value) => Math.max(0, Math.min(1, value));
function evenly({ ctx, stage }, at, draw) {
const wide = wideOf(stage.camera);
if (wide === 1) {
draw();
return;
}
ctx.save();
ctx.translate(...at);
ctx.scale(1 / wide, 1);
ctx.translate(-at[0], -at[1]);
draw();
ctx.restore();
}
function write(ctx, text, { at, size, colour, align = 'left' }) {
ctx.font = `${size}px ${FONT}`;
ctx.textAlign = align;
ctx.textBaseline = 'middle';
ctx.fillStyle = colour;
ctx.fillText(text, at[0], at[1]);
}
function drawLarge(pen, draw) {
const scale = wordScale(pen.stage.size);
const shrunk = (box) => box && Object.fromEntries(Object.entries(box).map(([side, at]) => [side, at / scale]));
pen.ctx.save();
pen.ctx.scale(scale, scale);
draw({ ...pen, scale, edges: shrunk(pen.edges), roomBox: shrunk(pen.roomBox) });
pen.ctx.restore();
}
function boxOf(stage, frame, shape) {
const pixels = shape.map((corner) => stage.pixelOf(frame, corner));
const across = pixels.map((pixel) => pixel[0]);
const down = pixels.map((pixel) => pixel[1]);
return { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) };
}
Object.assign($out, { TURN, line, paint, circle: traceCircle, segment: traceLine, outline: traceShape, clamp });
},
'src/view/room/trace.js': ($out, $need, $part, $here) => {
Object.assign($out, { traceShape, addLine, traceCrown, traceLine, traceCircle, fill, stroke, paint, line, drawCross });
const { COLOURS } = $need('src/view/palette.js');
const TURN = Math.PI * 2;
function traceShape(ctx, shape, offset = [0, 0]) {
ctx.beginPath();
shape.forEach((corner, i) => {
const place = [corner[0] + offset[0], corner[1] + offset[1]];
if (i) ctx.lineTo(...place);
else ctx.moveTo(...place);
});
ctx.closePath();
}
function addLine(ctx, from, to) {
ctx.moveTo(from[0], from[1]);
ctx.lineTo(to[0], to[1]);
}
const CROWN = { base: 0.85, side: 1, high: 0.95, dent: 0.45, low: 0.45, top: 1.2 };
function traceCrown(ctx, at, half) {
const right = [[CROWN.dent, CROWN.low], [CROWN.side, CROWN.high], [CROWN.base, 0]];
const left = right.map(([across, up]) => [-across, up]).reverse();
traceShape(ctx, [...left, [0, CROWN.top], ...right].map(([across, up]) => [across * half, -up * half]), at);
}
function traceLine(ctx, from, to) {
ctx.beginPath();
addLine(ctx, from, to);
}
function traceCircle(ctx, at, radius) {
ctx.beginPath();
ctx.arc(at[0], at[1], radius, 0, TURN);
}
function traceCross(ctx, [across, down], reach) {
const [left, right, top, low] = [across - reach, across + reach, down - reach, down + reach];
ctx.beginPath();
addLine(ctx, [left, top], [right, low]);
addLine(ctx, [right, top], [left, low]);
}
function fill(ctx, colour, alpha = 1) {
ctx.globalAlpha = alpha;
ctx.fillStyle = colour;
ctx.fill();
}
function stroke(ctx, colour, width) {
ctx.strokeStyle = colour;
ctx.lineWidth = width;
ctx.stroke();
}
function paint(ctx, colour, alpha = 1) {
fill(ctx, colour, alpha);
ctx.globalAlpha = 1;
}
function line(ctx, { colour, width, alpha = 1 }) {
ctx.globalAlpha = alpha;
stroke(ctx, colour, width);
ctx.globalAlpha = 1;
}
function drawCross(ctx, at, { reach, width, edge, colour }) {
ctx.lineCap = 'round';
traceCross(ctx, at, reach);
stroke(ctx, COLOURS.bg, width + edge);
stroke(ctx, colour, width);
ctx.lineCap = 'butt';
}
Object.assign($out, { TURN });
},
'src/view/layout.js': ($out, $need, $part, $here) => {
Object.assign($out, { groundOf });
const WORDS = { short: 500, per: 1000, most: 1.6 };
const WIDE = 1.5;
const HIGH = { topLine: 62, title: 55, row: 28 };
const WIDE_GROUND = { above: 64, below: 56 };
const BUTTON_ROW = 72;
const TOP_LINE = 50;
const wordScale = ({ width, height }) => (
Math.min(WORDS.most, 1 + Math.max(0, Math.min(width, height) - WORDS.short) / WORDS.per)
);
const isWide = ({ width, height }) => width / height >= WIDE;
function groundOf(size, rows) {
const scale = wordScale(size);
if (isWide(size)) return { above: WIDE_GROUND.above * scale, below: WIDE_GROUND.below };
return { above: HIGH.topLine * scale, below: BUTTON_ROW + (HIGH.title + rows * HIGH.row) * scale };
}
Object.assign($out, { BUTTON_ROW, TOP_LINE, wordScale, isWide });
},
'src/view/scene/hint.js': ($out, $need, $part, $here) => {
Object.assign($out, { hintOf });
const { BOARD, BOARD_FRAME } = $need('src/core/board.js');
const { BUTTON_ROW, TOP_LINE } = $need('src/view/layout.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { boxOf, write } = $need('src/view/scene/pen.js');
const { brimOf, fitted, paintBacking, wrapped } = $need('src/view/scene/rows.js');
const HINT = { below: 34, gap: 18, under: 20, least: 20, margin: 12, pad: 8, rim: 5 };
const PLAIN = { size: 26, alpha: 0.85, colour: COLOURS.ink };
const NAME = { size: 32, alpha: 1 };
const LEAD = 1.1;
const MAP = { edge: 16, gap: 10, least: 180 };
const BUTTONS = { side: 100, pair: 184, power: 246, wide: 600 };
const LEAST_LETTERS = 20;
const half = ({ size }) => size / 2;
const rowTop = ({ edges, scale }) => edges.bottom - BUTTON_ROW / scale;
function sentencesOf({ state: { hint, call }, say }) {
const name = call ? { ...NAME, colour: sectorColour(call.sector) } : PLAIN;
return hint.split('\n').map((text, i) => ({ ...(i ? PLAIN : name), text: say(text) }));
}
function stacked(ctx, sentences, room) {
const share = Math.min(...sentences.map(({ text, size }) => fitted(ctx, text, { size, room }).size / size));
const rows = [];
for (const sentence of sentences) {
const row = { ...sentence, ...fitted(ctx, sentence.text, { size: Math.floor(sentence.size * share), room }) };
const above = rows.at(-1);
rows.push({ ...row, down: above ? above.down + (half(above) + half(row)) * LEAD : 0 });
}
const [first, last] = [rows[0], rows.at(-1)];
return { rows, first, last, deep: last.down, width: Math.max(...rows.map(({ width }) => width)) };
}
const acrossOf = ({ edges }) => [edges.left + HINT.margin, edges.right - HINT.margin];
function mapBoxOf({ stage, scale }) {
const { left, top, bottom } = boxOf(stage, BOARD_FRAME, BOARD);
return { left: left / scale, top: top / scale, bottom: bottom / scale };
}
function columnPlace(pen, map) {
const { ctx, edges } = pen;
const room = map.left - edges.left - 2 * MAP.edge;
if (room < MAP.least) return null;
const inRows = (sentence) => wrapped(ctx, sentence.text, { size: sentence.size, room }).map((text) => ({ ...sentence, text }));
const { rows, last, deep } = stacked(ctx, sentencesOf(pen).flatMap(inRows), room);
return { rows, at: [edges.left + MAP.edge, rowTop(pen) - MAP.gap - half(last) - deep], align: 'left' };
}
function hasPowerInMiddle({ state, scale, edges }) {
const wide = edges.right - edges.left;
return Boolean(state.power) && wide * scale < BUTTONS.wide && wide < edges.bottom - edges.top;
}
function betweenButtons(pen) {
const { state, scale, edges } = pen;
if (hasPowerInMiddle(pen)) return [edges.middle, edges.middle];
const atLeft = state.mode === 'board' && state.board.echo ? BUTTONS.pair : BUTTONS.side;
const atRight = state.power ? BUTTONS.power : BUTTONS.side;
return [edges.left + atLeft / scale, edges.right - atRight / scale];
}
function meetsButtons(pen, width) {
const [left, right] = betweenButtons(pen);
return pen.edges.middle - width / 2 < left || pen.edges.middle + width / 2 > right;
}
function groundsOf(pen, map) {
const { edges, scale, state } = pen;
const across = acrossOf(pen);
return [
{ across, down: [map.bottom + MAP.gap, rowTop(pen)], isBelow: true, least: 0 },
{ across, down: [state.board.card ? map.top : edges.top + TOP_LINE, map.top], least: 0 },
{ across: betweenButtons(pen), down: [map.bottom, edges.bottom], least: LEAST_LETTERS / scale },
];
}
function onGround(ctx, sentences, { across: [left, right], down: [top, bottom], isBelow, least }) {
if (right <= left) return null;
const { rows, first, last, deep } = stacked(ctx, sentences, right - left);
const free = bottom - top - half(first) - deep - half(last);
if (free < 0 || last.size < least) return null;
return { rows, at: [(left + right) / 2, top + (isBelow ? 0 : free / 2) + half(first)], align: 'center' };
}
function stripPlace(pen, map, sentences) {
const places = groundsOf(pen, map).map((ground) => onGround(pen.ctx, sentences, ground));
return places.find(Boolean) ?? null;
}
const inOneRow = ([name, line]) => [{ ...name, text: `${name.text}: ${line.text}` }];
function mapPlace(pen) {
const map = mapBoxOf(pen);
const sentences = sentencesOf(pen);
const place = columnPlace(pen, map) ?? stripPlace(pen, map, sentences);
return place ?? (pen.state.call ? stripPlace(pen, map, inOneRow(sentences)) : null);
}
function topOf(pen, deep) {
const { stage, scale, edges, roomBox } = pen;
const below = roomBox
? roomBox.bottom + brimOf(pen, 'below') + HINT.gap
: boxOf(stage, BOARD_FRAME, BOARD).bottom / scale + HINT.below;
return Math.min(below, edges.bottom - HINT.least - deep);
}
function freeTop(pen, { last, deep, width }, banner) {
const top = Math.max(topOf(pen, deep), banner + HINT.under);
const hidden = top + deep + half(last) > rowTop(pen) && meetsButtons(pen, width);
return hidden ? { top: rowTop(pen) - HINT.rim - half(last) - deep, raised: true } : { top, raised: false };
}
function roomPlace(pen, banner) {
const [left, right] = acrossOf(pen);
const lines = stacked(pen.ctx, sentencesOf(pen), right - left);
const { rows, first, last, deep, width } = lines;
const { top, raised } = freeTop(pen, lines, banner);
if (raised && banner) return null;
const wide = width + 2 * HINT.pad;
const box = [pen.edges.middle - wide / 2, top - half(first) - HINT.rim, wide, half(first) + deep + half(last) + 2 * HINT.rim];
return { rows, at: [pen.edges.middle, top], align: 'center', backing: raised || rows.length > 1 ? box : null };
}
function placeOf(pen, banner) {
const { mode, call } = pen.state;
const free = mode === 'board' || mode === 'ending' ? mapPlace(pen) : null;
return free ?? (call ? null : roomPlace(pen, banner));
}
function paintHint(ctx, { rows, at: [across, top], align, backing }, shown) {
ctx.globalAlpha = shown;
if (backing) paintBacking(ctx, backing);
for (const { text, size, colour, alpha, down } of rows) {
ctx.globalAlpha = alpha * shown;
write(ctx, text, { at: [across, top + down], size, colour, align });
}
}
function hintOf(pen, banner) {
const { ctx, state } = pen;
if (!state.hint) return null;
if (state.mode === 'flight' || state.mode === 'lock') return { text: state.hint, paint: null };
const place = placeOf(pen, banner);
return place && { text: state.hint, paint: (shown) => paintHint(ctx, place, shown) };
}
},
'src/view/room/aim.js': ($out, $need, $part, $here) => {
Object.assign($out, { aimOf, offBody, drawAimLines });
const { COLOURS } = $need('src/view/palette.js');
const { drawCross, stroke, traceCircle, traceLine } = $need('src/view/room/trace.js');
const AIM = { width: 0.1, dash: 0.28, gap: 0.2, speed: 4, end: 0.3, clear: 1.2 };
const CROSS = { reach: 0.24, width: 0.15, edge: 0.14 };
function aimOf(room, look) {
const aiming = look.live && look.aim && !room.dash && !room.over;
if (!aiming) return { preview: null, cancel: false };
return { preview: look.aim.cancel ? null : look.aim.preview, cancel: look.aim.cancel };
}
function colourOf({ hits, bites, gains, bursts, mark, power }) {
if (hits.length || bites.length) return COLOURS.red;
return gains.length || bursts.length || mark || power ? COLOURS.ink : COLOURS.pale;
}
function drawEnd(ctx, at, { colour, idle }) {
if (idle && colour === COLOURS.pale) {
drawCross(ctx, at, { ...CROSS, colour });
return;
}
traceCircle(ctx, at, AIM.end);
stroke(ctx, colour, AIM.width);
}
function offBody(from, to) {
const [across, down] = [to[0] - from[0], to[1] - from[1]];
const part = Math.min(1, AIM.clear / (Math.hypot(across, down) || 1));
return [from[0] + across * part, from[1] + down * part];
}
function drawAimLines({ ctx, time }, preview) {
if (!preview) return;
const colour = colourOf(preview);
for (const path of preview.paths) {
ctx.setLineDash([AIM.dash, AIM.gap]);
ctx.lineDashOffset = -time * AIM.speed;
traceLine(ctx, offBody(path.from, path.to), path.to);
stroke(ctx, colour, AIM.width);
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
drawEnd(ctx, path.to, { colour, idle: preview.idle });
}
}
},
'src/view/cast/springs.js': ($out, $need, $part, $here) => {
Object.assign($out, { smooth, follow });
const FULL_TURN = Math.PI * 2;
const SMOOTH = 3;
const hold = (value, least, most) => Math.max(least, Math.min(most, value));
const mix = (from, to, done) => from + (to - from) * done;
const mixPoint = (from, to, done) => [mix(from[0], to[0], done), mix(from[1], to[1], done)];
function smooth(done) {
const part = hold(done, 0, 1);
return part * part * (SMOOTH - 2 * part);
}
const nearestTurn = (angle, goal) => goal + Math.round((angle - goal) / FULL_TURN) * FULL_TURN;
const createSpring = (value = 0) => ({ value, speed: 0 });
function settle({ gap, speed }, rate, seconds) {
const push = speed + rate * gap;
const fade = Math.exp(-rate * seconds);
return { gap: (gap + push * seconds) * fade, speed: (speed - rate * push * seconds) * fade };
}
function swing({ gap, speed }, { rate, damping }, seconds) {
const beat = rate * Math.sqrt(1 - damping * damping);
const push = (speed + damping * rate * gap) / beat;
const fade = Math.exp(-damping * rate * seconds);
const [cos, sin] = [Math.cos(beat * seconds), Math.sin(beat * seconds)];
const next = (gap * cos + push * sin) * fade;
return { gap: next, speed: fade * beat * (push * cos - gap * sin) - damping * rate * next };
}
function follow(spring, goal, { rate, damping = 1, seconds }) {
const now = { gap: spring.value - goal, speed: spring.speed };
const next = damping < 1 ? swing(now, { rate, damping }, seconds) : settle(now, rate, seconds);
spring.value = goal + next.gap;
spring.speed = next.speed;
return spring.value;
}
Object.assign($out, { hold, mix, mixPoint, nearestTurn, createSpring });
},
'src/view/scene/screen.js': ($out, $need, $part, $here) => {
Object.assign($out, { createSafeAreas, cameraOf, restOf, boardViewOf, passedOf });
const { roomById } = $need('src/core/levels.js');
const { groundRound } = $need('src/core/room/twists.js');
const { LOCK_COAST, boardCamera, endingCamera, flightCamera, inSafeArea, targetCamera, viewSize } = $need('src/view/camera.js');
const { wideOf } = $need('src/view/stage.js');
const { clamp } = $need('src/view/scene/pen.js');
const SIDES = ['top', 'right', 'bottom', 'left'];
function readSafe({ win, root }) {
const style = win.getComputedStyle(root);
const inset = (side) => Number.parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
return Object.fromEntries(SIDES.map((side) => [side, inset(side)]));
}
function createSafeAreas(kit) {
const held = { key: '', safe: null };
return () => {
const { width, height } = kit.stage.size;
const key = `${width}x${height}`;
if (key !== held.key) Object.assign(held, { key, safe: readSafe(kit) });
return held.safe;
};
}
function lockTarget(scene, state) {
if (scene.flight) return scene.flight.to;
const room = roomById(state.board.here);
return { view: 'spot', frame: { x: room.x, y: room.y, k: room.k }, at: [0, 0] };
}
function lockCamera(scene, state, size) {
const { flight, rest } = scene;
const coasts = !scene.kit.calm && flight?.kind === 'lock' && rest < LOCK_COAST;
if (coasts) return flightCamera({ ...flight, elapsed: flight.seconds + rest }, size);
return targetCamera(lockTarget(scene, state), size);
}
const viewOf = (layer) => (
layer ? { view: 'layer', frame: layer.frame, shape: layer.room.shape, ground: groundRound(layer.room) } : { view: 'board' });
const CAMERAS = {
room: (_, { run }, size) => targetCamera(viewOf(run.layers.at(-1)), size),
flight: (scene, { flight }, size) => (scene.kit.calm ? targetCamera(flight.to, size) : flightCamera(flight, size)),
lock: lockCamera,
ending: (_, { ending }, size) => endingCamera(ending, size),
};
function cameraOf(scene, state) {
const safe = scene.safe();
const size = viewSize(scene.kit.stage.size, safe);
const camera = CAMERAS[state.mode]?.(scene, state, size) ?? boardCamera(size);
return inSafeArea(camera, safe);
}
function restOf(scene, layer) {
const safe = scene.safe();
return inSafeArea(targetCamera(viewOf(layer), viewSize(scene.kit.stage.size, safe)), safe);
}
function boardViewOf(scene) {
const { stage } = scene.kit;
const rest = boardCamera(viewSize(stage.size, scene.safe()));
return { zoom: stage.camera.s / rest.s, boardWide: wideOf(rest) };
}
function passedOf(scene, outer, inner) {
const { stage } = scene.kit;
const size = viewSize(stage.size, scene.safe());
const [from, to] = [outer, inner].map((layer) => targetCamera(viewOf(layer), size).s);
return clamp(Math.log(stage.camera.s / from) / Math.log(to / from));
}
},
'src/view/camera.js': ($out, $need, $part, $here) => {
Object.assign($out, { boardCamera, layerCamera, extent, spotCamera, targetCamera, flightCamera, endingCamera, viewSize, inSafeArea });
const { ENDING } = $need('src/core/ending.js');
const { KERNEL } = $need('src/core/levels.js');
const { hold, smooth } = $need('src/view/cast/springs.js');
const { BUTTON_ROW, TOP_LINE, groundOf, isWide, wordScale } = $need('src/view/layout.js');
const BOARD_VIEW = { width: 10.7, height: 14.5, reserved: 96, lift: 10 };
const WIDE_VIEW = { width: 10.5, height: 14.5, column: 332, least: 1.1, most: 1.75 };
const LAYER_VIEW = { padX: 1.6, padY: 1.7, lift: 4 };
const SPOT_SPAN = 3.4;
const FLAT_ZOOM = 0.02;
const EASE = { gain: 4, power: 3 };
function wideCamera(size) {
const { width, height } = size;
const scale = wordScale(size);
const [top, column] = [TOP_LINE * scale, WIDE_VIEW.column * scale];
const zoom = (height - top - BUTTON_ROW) / WIDE_VIEW.height;
const across = WIDE_VIEW.width * zoom;
const wide = Math.min(WIDE_VIEW.most, (width - column) / across);
if (wide < WIDE_VIEW.least) return null;
const left = Math.max((width - across * wide) / 2, column);
const middle = left + (across * wide) / 2;
return { x: (width / 2 - middle) / (zoom * wide), y: (BUTTON_ROW - top) / 2 / zoom, s: zoom, wide };
}
function boardCamera(size) {
return wideCamera(size) ?? plainCamera(size);
}
function plainCamera({ width, height }) {
const { width: across, height: down, reserved, lift } = BOARD_VIEW;
const scale = Math.min(width / across, (height - reserved) / down);
return { x: 0, y: -lift / scale, s: scale };
}
function layerCamera(size, { frame, shape, ground: { roof, below: hangs, rows } }) {
const { width, height } = size;
const [left, right] = extent(shape, 0);
const [top, bottom] = extent(shape, 1);
const { padX, padY, lift } = LAYER_VIEW;
const { above, below } = groundOf(size, rows);
const high = bottom - top + padY;
const low = isWide(size) ? 0 : Math.max(0, hangs - padY / 2);
const zoom = Math.min(width / (right - left + padX), (height - above - below) / (high + roof + low));
const half = (high * zoom) / 2;
const middle = hold(height / 2 + lift, above + roof * zoom + half, height - below - low * zoom - half);
return {
x: frame.x + ((left + right) / 2) * frame.k,
y: frame.y + ((top + bottom) / 2 - (middle - height / 2) / zoom) * frame.k,
s: zoom / frame.k,
};
}
function extent(shape, axis) {
const values = shape.map((corner) => corner[axis]);
return [Math.min(...values), Math.max(...values)];
}
function spotCamera({ width, height }, frame, at) {
const zoom = Math.min(width, height) / SPOT_SPAN;
return { x: frame.x + at[0] * frame.k, y: frame.y + at[1] * frame.k, s: zoom / frame.k };
}
function targetCamera(target, size) {
if (target.view === 'layer') return layerCamera(size, target);
if (target.view === 'spot') return spotCamera(size, target.frame, target.at);
return boardCamera(size);
}
const LOCK_COAST = 0.25;
function flightCamera(flight, size) {
const coast = flight.kind === 'lock' ? LOCK_COAST : 0;
const progress = Math.min(1, flight.elapsed / (flight.seconds + coast));
const to = targetCamera(flight.to, size);
if (progress >= 1) return to;
return between(targetCamera(flight.from, size), to, easeInOut(progress));
}
function easeInOut(progress) {
const { gain, power } = EASE;
if (progress < 1 / 2) return gain * progress ** power;
return 1 - (2 - 2 * progress) ** power / 2;
}
function axisBetween(from, to, eased) {
const scale = from.s * (to.s / from.s) ** eased;
const flat = Math.abs(to.s / from.s - 1) < FLAT_ZOOM;
const rest = flat ? 1 - eased : (1 / scale - 1 / to.s) / (1 / from.s - 1 / to.s);
return { at: to.at + (from.at - to.at) * rest, s: scale };
}
const ENDING_VIEW = { near: 2.4, above: 0.45, in: ENDING.hop, back: 1.3 };
function endingCamera({ elapsed }, size) {
const board = boardCamera(size);
const close = { ...board, x: KERNEL.x, y: KERNEL.y - ENDING_VIEW.above, s: board.s * ENDING_VIEW.near };
const gone = smooth(hold((elapsed - ENDING.wake) / ENDING_VIEW.back, 0, 1));
return gone > 0 ? between(close, board, gone) : between(board, close, smooth(hold(elapsed / ENDING_VIEW.in, 0, 1)));
}
const acrossOf = ({ x, s, wide = 1 }) => ({ at: x, s: s * wide });
const downOf = ({ y, s }) => ({ at: y, s });
function between(from, to, eased) {
const across = axisBetween(acrossOf(from), acrossOf(to), eased);
const down = axisBetween(downOf(from), downOf(to), eased);
return { x: across.at, y: down.at, s: down.s, wide: across.s / down.s };
}
const EDGE = 10;
function viewSize(size, safe) {
return {
...size,
width: size.width - safe.left - safe.right - 2 * EDGE,
height: size.height - safe.top - safe.bottom,
};
}
function inSafeArea(camera, safe) {
return {
...camera,
x: camera.x - (safe.left - safe.right) / 2 / (camera.s * (camera.wide ?? 1)),
y: camera.y - (safe.top - safe.bottom) / 2 / camera.s,
};
}
Object.assign($out, { LOCK_COAST });
},
'src/core/ending.js': ($out, $need, $part, $here) => {
Object.assign($out, { roomLight });
const ENDING = { hop: 1.1, land: 1.5, plunge: 1.75, turn: 2.2, wake: 2.6, free: 3.7, shine: 4.6, over: 7 };
const BEATS = ['plunge', 'turn', 'wake', 'shine'];
const share = (value) => Math.max(0, Math.min(1, value));
const WAVE = { seconds: 1.9, far: 7.5 };
const DARK = { rest: 0.1, falls: 0.8, rise: 0.45 };
const sinceWake = ({ x, y }, elapsed) => elapsed - ENDING.wake - (Math.hypot(x, y) / WAVE.far) * WAVE.seconds;
const nightAt = (elapsed) => share(elapsed / DARK.falls);
function roomLight(room, elapsed) {
const night = 1 - (1 - DARK.rest) * nightAt(elapsed);
return Math.max(night, share(sinceWake(room, elapsed) / DARK.rise));
}
const beatsBetween = (from, to) => BEATS.filter((beat) => ENDING[beat] > from && ENDING[beat] <= to);
Object.assign($out, { ENDING, BEATS, sinceWake, nightAt, beatsBetween });
},
'src/view/scene/legend.js': ($out, $need, $part, $here) => {
Object.assign($out, { createLegend });
const { drawFoeIcon } = $need('src/view/cast/foe/index.js');
const { wordScale } = $need('src/view/layout.js');
const { COLOURS } = $need('src/view/palette.js');
const { TURN, circle, clamp, line, outline, paint, segment, write } = $need('src/view/scene/pen.js');
const CELL = { wide: 88, high: 64, wall: 3.5, line: 2, base: '#04070d', pocket: '#05080f', claimed: 0.34 };
const FIRST = { ceiling: 30, floor: 40 };
const SECOND = { left: 48, right: 41 };
const FOE = { size: 23, ring: 16.5, track: 2, trackAlpha: 0.34, bar: 5, mark: 6.5, markTurn: 0.025 };
const BURST = { size: 25, ring: 18, width: 3, rays: 8, from: 22, to: 28 };
const ARROW = { wide: 7, high: 14, width: 3 };
const GAP = 26;
const TEXT = { row: 18, column: 26, below: 17, beside: 14, longest: 5.9, alpha: 0.9 };
const SCALE = { least: 0.8, row: 1.5, column: 1 };
const GROUND = { beside: 200, above: 16, right: 34, edge: 14, top: 66 };
const POP = { seconds: 0.26, gap: 0.2, over: 1.5 };
const TOP = -TURN / 2 / 2;
const cutAt = (down) => FIRST.ceiling + ((FIRST.floor - FIRST.ceiling) * down) / CELL.high;
const WALL = [[0, 0], [CELL.wide, 0], [CELL.wide, CELL.high], [0, CELL.high]];
const LARGE = [[FIRST.ceiling, 0], [CELL.wide, 0], [CELL.wide, CELL.high], [FIRST.floor, CELL.high]];
const SMALL = [[FIRST.ceiling, 0], [CELL.wide, 0], [CELL.wide, SECOND.right], [cutAt(SECOND.left), SECOND.left]];
const PICTURES = [
{ words: 'CUT ITS ROOM', pocket: LARGE, left: 62, top: 32, filled: 0.3, heat: 0 },
{ words: 'THE RING FILLS', pocket: SMALL, left: 62, top: 22, filled: 0.8, heat: 0.24 },
{ words: 'IT BURSTS', pocket: null, left: 44, top: 32 },
];
const LAST = PICTURES.length - 1;
const ROW = {
wide: PICTURES.length * CELL.wide + LAST * GAP, high: CELL.high + TEXT.below + TEXT.row / 2, most: SCALE.row,
};
const COLUMN = {
wide: CELL.wide + TEXT.beside + TEXT.column * TEXT.longest, high: PICTURES.length * CELL.high + LAST * GAP,
most: SCALE.column,
};
function scaleOf({ edges }, full, free) {
const most = full.most * wordScale({ width: edges.right - edges.left, height: edges.bottom - edges.top });
return Math.min(most, free.wide / full.wide, free.high / full.high);
}
function columnAt(pen, left) {
const { edges, roomBox } = pen;
const scale = scaleOf(pen, COLUMN, {
wide: edges.right - GROUND.edge - left, high: edges.bottom - edges.top - 2 * GROUND.edge,
});
return {
scale, left, top: (roomBox.top + roomBox.bottom - COLUMN.high * scale) / 2, across: 0, down: CELL.high + GAP,
caption: { left: CELL.wide + TEXT.beside, top: CELL.high / 2, align: 'left', size: TEXT.column },
};
}
function rowAt(pen, bottom) {
const { edges } = pen;
const high = bottom - edges.top - GROUND.top;
const scale = scaleOf(pen, ROW, { wide: edges.right - edges.left - 2 * GROUND.edge, high });
return {
scale, left: edges.middle - (ROW.wide * scale) / 2, top: bottom - (high + ROW.high * scale) / 2,
across: CELL.wide + GAP, down: 0,
caption: { left: CELL.wide / 2, top: CELL.high + TEXT.below, align: 'center', size: TEXT.row },
};
}
function placeOf(pen) {
const { edges, roomBox } = pen;
const left = roomBox.right + GROUND.right;
if (edges.right - GROUND.edge - left >= GROUND.beside) return columnAt(pen, left);
return rowAt(pen, roomBox.top - GROUND.above);
}
function drawRing(ctx, { left, top, filled }) {
circle(ctx, [left, top], FOE.ring);
line(ctx, { colour: COLOURS.ink, width: FOE.track, alpha: FOE.trackAlpha });
const end = TOP + filled * TURN;
ctx.beginPath();
ctx.arc(left, top, FOE.ring, TOP, end);
line(ctx, { colour: COLOURS.red, width: FOE.bar });
ctx.beginPath();
ctx.arc(left, top, FOE.ring, end - FOE.markTurn * TURN, end);
line(ctx, { colour: COLOURS.ink, width: FOE.mark });
}
function drawPocket(ctx, picture) {
outline(ctx, picture.pocket);
paint(ctx, CELL.pocket);
paint(ctx, COLOURS.red, picture.heat);
line(ctx, { colour: COLOURS.teal, width: CELL.line });
drawRing(ctx, picture);
drawFoeIcon(ctx, { at: [picture.left, picture.top], size: FOE.size, colour: COLOURS.red });
}
function drawBurst(ctx, { left, top }) {
for (let i = 0; i < BURST.rays; i += 1) {
const [dx, dy] = [Math.cos((i / BURST.rays) * TURN), Math.sin((i / BURST.rays) * TURN)];
segment(ctx, [left + dx * BURST.from, top + dy * BURST.from], [left + dx * BURST.to, top + dy * BURST.to]);
line(ctx, { colour: COLOURS.ink, width: BURST.width });
}
circle(ctx, [left, top], BURST.ring);
line(ctx, { colour: COLOURS.ink, width: BURST.width });
drawFoeIcon(ctx, { at: [left, top], size: BURST.size, colour: COLOURS.ink });
}
function drawPicture(ctx, picture) {
outline(ctx, WALL);
paint(ctx, CELL.base);
paint(ctx, COLOURS.teal, CELL.claimed);
if (picture.pocket) drawPocket(ctx, picture);
else drawBurst(ctx, picture);
outline(ctx, WALL);
line(ctx, { colour: COLOURS.teal, width: CELL.wall });
}
function drawArrow(ctx, { down }) {
ctx.save();
if (down) ctx.translate(CELL.wide / 2, -GAP / 2);
else ctx.translate(-GAP / 2, CELL.high / 2);
if (down) ctx.rotate(TURN / 2 / 2);
ctx.beginPath();
ctx.moveTo(-ARROW.wide / 2, -ARROW.high / 2);
ctx.lineTo(ARROW.wide / 2, 0);
ctx.lineTo(-ARROW.wide / 2, ARROW.high / 2);
line(ctx, { colour: COLOURS.dim, width: ARROW.width });
ctx.restore();
}
function drawCell(ctx, place, { index, grow }) {
const { scale, left, top, across, down } = place;
ctx.save();
ctx.translate(left + index * across * scale, top + index * down * scale);
ctx.scale(scale, scale);
if (index) drawArrow(ctx, place);
ctx.translate(CELL.wide / 2, CELL.high / 2);
ctx.scale(grow, grow);
ctx.translate(-CELL.wide / 2, -CELL.high / 2);
drawPicture(ctx, PICTURES[index]);
ctx.restore();
}
function writeCaption(ctx, place, { index, shown }) {
const { scale, left, top, across, down, caption } = place;
const at = [left + (index * across + caption.left) * scale, top + (index * down + caption.top) * scale];
ctx.globalAlpha = TEXT.alpha * shown;
write(ctx, PICTURES[index].words, { at, size: caption.size * scale, colour: COLOURS.ink, align: caption.align });
ctx.globalAlpha = 1;
}
const popped = (part) => 1 + (part - 1) ** 2 * ((POP.over + 1) * (part - 1) + POP.over);
function createLegend(calm) {
let age = 0;
return {
step(seconds, { legend }) {
age = legend ? age + seconds : 0;
},
draw(pen) {
if (!pen.state.legend || !pen.roomBox || !age) return;
const place = placeOf(pen);
if (place.scale < SCALE.least) return;
PICTURES.forEach((_, index) => {
const part = calm ? 1 : clamp((age - index * POP.gap) / POP.seconds);
const shown = clamp(part * 2 - 1);
if (part > 0) drawCell(pen.ctx, place, { index, grow: popped(part) });
if (shown > 0) writeCaption(pen.ctx, place, { index, shown });
});
},
};
}
},
'src/view/cast/foe/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { createFoe, drawFoeIcon, drawFoeSign });
const { foeColour } = $need('src/view/palette.js');
const { burstPoseOf, drawBurst, showsBurst, stepBurst } = $need('src/view/cast/foe/burst.js');
const { clothsOf, drawFoeBody, drawFoeEyes, drawIcon, drawSign } = $need('src/view/cast/foe/draw.js');
const { createRig, landedOf, poseOf, stepRig } = $need('src/view/cast/foe/rig.js');
const { breakingOf, hearStates } = $need('src/view/cast/foe/states.js');
const isGone = ({ room, foe, burst }) => burst !== null || !room.foes.includes(foe);
function step(rig, seconds, sight) {
if (!isGone(rig)) stepRig(rig, seconds, sight);
else if (rig.burst === null || showsBurst(rig)) stepBurst(rig, seconds, sight);
}
function pose(rig) {
if (rig.burst === null) return poseOf(rig);
return showsBurst(rig) ? burstPoseOf(rig) : null;
}
function createFoe(room, foe) {
const rig = createRig(room, foe);
const rim = foeColour(foe.key);
const ink = { rim, clothAt: clothsOf(rim) };
return {
hear: (event) => hearStates(rig, event),
step: (seconds, sight) => step(rig, seconds, sight),
pose: () => pose(rig),
draw: ({ ctx }) => (rig.burst === null ? drawFoeBody(ctx, rig, ink) : drawBurst(ctx, rig, ink)),
drawEyes: ({ ctx }) => drawFoeEyes(ctx, rig),
isBurst: () => showsBurst(rig),
lunge: () => rig.states.lunge,
breaking: () => breakingOf(rig),
arriving: () => rig.drop > 0,
landed: () => landedOf(rig),
};
}
function drawFoeIcon(ctx, look) {
drawIcon(ctx, look);
}
function drawFoeSign(ctx, look) {
drawSign(ctx, look);
}
},
'src/view/cast/foe/states.js': ($out, $need, $part, $here) => {
Object.assign($out, { createStates, stepStates, hearStates, shiftOf });
const { segmentDistance } = $need('src/core/geometry.js');
const { foeIsOpen, isShielded, pressureOf, sizeOf } = $need('src/core/room.js');
const { createSpring, follow, hold, mix, smooth } = $need('src/view/cast/springs.js');
const SWELL = { empty: 0.92, full: 1.08, rest: 1, rate: 14, damping: 0.6 };
const SHIVER = { from: 0.7, side: 0.027, down: 0.012, sideRate: 61, downRate: 47 };
const FOLD = { rate: 14, damping: 0.8 };
const BREAK = 0.3;
const LUNGE = [
{ at: 0, part: 1 }, { at: 0.03, part: 1 }, { at: 0.12, part: 0.3 }, { at: 0.2, part: -0.14 }, { at: 0.28, part: 0.05 },
{ at: 0.35, part: 0 },
];
const OVER = LUNGE.at(-1).at;
const BLOW = { far: 0.52, grow: 0.5 };
const STING = { white: 0.05, seconds: 0.35, side: 0.12, rate: 55 };
function pressOn({ room, foe }) {
if (!foeIsOpen(room, foe)) return { press: 0, swollen: SWELL.rest };
const press = hold(pressureOf(room, foe), 0, 1);
return { press, swollen: mix(SWELL.empty, SWELL.full, press) };
}
function createStates(room, foe) {
const shielded = isShielded(room, foe);
const { press, swollen } = pressOn({ room, foe });
const big = sizeOf(foe);
return {
shielded, press, swell: createSpring(swollen),
fold: createSpring(shielded ? 1 : 0), broke: BREAK, struck: OVER, toHero: [0, 0], lunge: 0, big, size: big, stung: STING.seconds,
shiver: [0, 0],
};
}
function lungeAt(struck) {
const time = Math.max(0, struck);
const next = LUNGE.findIndex(({ at }) => at > time);
if (next < 0) return 0;
const [from, to] = [LUNGE[next - 1], LUNGE[next]];
return mix(from.part, to.part, smooth((time - from.at) / (to.at - from.at)));
}
function followShield(states, { room, foe }, seconds) {
const shielded = isShielded(room, foe);
states.broke = states.shielded && !shielded ? 0 : Math.min(BREAK, states.broke + seconds);
states.shielded = shielded;
follow(states.fold, shielded ? 1 : 0, { ...FOLD, seconds });
}
function followPressure(states, rig, seconds) {
const { press, swollen } = pressOn(rig);
states.press = press;
follow(states.swell, swollen, { ...SWELL, seconds });
}
function shake({ shiver, press, stung }, { time, phase, calm }) {
const hurt = calm ? 0 : STING.side * Math.max(0, 1 - Math.max(0, stung) / STING.seconds);
const much = calm ? 0 : hold((press - SHIVER.from) / (1 - SHIVER.from), 0, 1);
shiver[0] = much * SHIVER.side * Math.sin(time * SHIVER.sideRate + phase) + hurt * Math.sin(Math.max(0, stung) * STING.rate);
shiver[1] = much * SHIVER.down * Math.sin(time * SHIVER.downRate + phase);
}
function measure(states) {
states.lunge = lungeAt(states.struck);
const swell = hold(states.swell.value, SWELL.empty, SWELL.full);
states.size = swell * (1 + BLOW.grow * states.lunge) * states.big;
}
function stepStates(rig, seconds) {
const { states } = rig;
states.struck = states.struck < 0 ? 0 : Math.min(OVER, states.struck + seconds);
states.stung = states.stung < 0 ? 0 : Math.min(STING.seconds, states.stung + seconds);
followShield(states, rig, seconds);
followPressure(states, rig, seconds);
shake(states, rig);
measure(states);
}
function isNearest({ room, foe }, { x, y }) {
const gapOf = (one) => Math.hypot(one.x - x, one.y - y);
return room.foes.includes(foe) && room.foes.every((other) => gapOf(other) >= gapOf(foe));
}
function victimOf(room, { x, y, paths }) {
if (!paths) return room.hero;
const gapOf = ({ from, head }) => segmentDistance([x, y], { from, to: head ?? from });
const struck = paths.reduce((best, path) => (gapOf(path) < gapOf(best) ? path : best));
return room[struck.who] ?? room.hero;
}
const stings = ({ room, foe }, event) => event.type === 'burst' && !event.boss && foe.boss && room.foes.includes(foe);
const isWhite = ({ states, calm }) => !calm && states.stung < STING.white;
function hearStates(rig, event) {
if (stings(rig, event)) rig.states.stung = -1;
if (event.type !== 'hit' || !['foe', 'boss'].includes(event.by) || !isNearest(rig, event)) return;
const { states, foe, room } = rig;
const hero = victimOf(room, event);
const [dx, dy] = [hero.x - foe.x, hero.y - foe.y];
const far = Math.hypot(dx, dy) || 1;
states.toHero = [dx / far, dy / far];
states.struck = -1;
measure(states);
}
function shiftOf({ states }, out) {
const { toHero, lunge, shiver } = states;
out[0] = toHero[0] * lunge * BLOW.far + shiver[0];
out[1] = toHero[1] * lunge * BLOW.far + shiver[1];
return out;
}
const breakingOf = ({ states }) => states.broke / BREAK;
Object.assign($out, { isWhite, breakingOf });
},
'src/core/room.js': ($out, $need, $part, $here) => {
Object.assign($out, { createRoom, stepRoom });
const { areaOf, farPoint, rimOf, rimPosition } = $need('src/core/geometry.js');
const { settle } = $need('src/core/room/burst.js');
const { advanceDash } = $need('src/core/room/dash.js');
const { moveFoes } = $need('src/core/room/foes.js');
const { powerOf } = $need('src/core/room/powers.js');
const { RULES, UNMEASURED } = $need('src/core/room/rules.js');
const { moveSpiders } = $need('src/core/room/spiders.js');
const { PLAIN, twistOf } = $need('src/core/room/twists.js');
({ previewAim: $out.previewAim } = $need('src/core/room/aim.js'));
({ startDash: $out.startDash } = $need('src/core/room/dash.js'));
({ RULES: $out.RULES, foeIsOpen: $out.foeIsOpen, isShielded: $out.isShielded, pressureOf: $out.pressureOf, radiusOf: $out.radiusOf, sizeOf: $out.sizeOf, speedFactor: $out.speedFactor } = $need('src/core/room/rules.js'));
({ canCutAway: $out.canCutAway } = $need('src/core/room/spiders.js'));
({ aimPaths: $out.aimPaths, closestPass: $out.closestPass } = $need('src/core/room/way.js'));
const FIRST_LOOK = { lit: 1, dark: 2.5 };
function foeOf({ x: px, y: py, vx, vy, ...marks }, { id, pocket, ease, seen }) {
const length = Math.hypot(vx, vy) || 1;
const way = { dx: vx / length, dy: vy / length, speed: length * ease };
return { id, x: px, y: py, ...way, ...marks, seen, pocket, near: UNMEASURED };
}
function twinOf({ shape, start, twin }) {
if (!twin) return null;
const [px, py] = farPoint(shape, start);
return { x: px, y: py };
}
function castOf(spec, pocket) {
const seen = spec.dark ? FIRST_LOOK.dark : FIRST_LOOK.lit;
const all = spec.foes.map((foe, id) => foeOf(foe, { id, pocket, ease: spec.ease ?? 1, seen }));
return { foes: all.filter((foe) => !foe.late), stock: all.filter((foe) => foe.late) };
}
function plainRoom(spec) {
const { shape, start, band, spiders = [] } = spec;
const rim = rimOf(shape);
const pocket = { shape };
return {
spec, shape, rim, total: areaOf(shape), need: spec.need || RULES.need, hearts: spec.hearts || RULES.hearts,
time: 0, cuts: 0, heat: 1, over: null, dash: null, landed: 0, queued: null, fuse: 0, chain: 0, grace: 0,
pockets: [pocket],
claimed: [],
hero: { x: start[0], y: start[1] },
twin: twinOf(spec),
band: band ? { ...band, x: 0 } : null,
...castOf(spec, pocket), twist: twistOf(spec.twist), own: null, lit: 0,
power: powerOf(spec.power), charge: 0, taken: [],
spiders: spiders.map(({ at, speed }) => ({ at: rimPosition(rim, at), speed, away: 0, fleeing: 0, squashed: false })),
events: [],
};
}
function createRoom(spec) {
const room = plainRoom(spec);
room.own = room.twist.create(room);
room.charge = room.power.sleeps(room) ? 0 : 1;
return room;
}
function burnFuse(room, seconds) {
if (room.fuse > 0) {
room.fuse -= seconds;
if (room.fuse > 0) return;
room.fuse = 0;
settle(room);
} else if (!room.dash) {
room.chain = 0;
}
}
function stepTwist(room, seconds) {
if (room.over) return;
room.twist.step(room, seconds);
if (!room.dash) settle(room);
}
function movePlay(room, seconds) {
room.heat = Math.min(RULES.heatMax, 1 + RULES.heat * room.time);
if (room.grace > 0) room.grace -= seconds;
burnFuse(room, seconds);
if (room.over) return;
if (room.band?.rate) room.band.x = Math.sin(room.time * room.band.rate) * room.band.reach;
moveFoes(room, seconds);
moveSpiders(room, seconds);
if (room.twist !== PLAIN) stepTwist(room, seconds);
}
function advance(room, seconds) {
room.time += seconds;
if (!room.over) movePlay(room, seconds);
if (room.over !== 'lost') advanceDash(room, seconds);
}
function stepRoom(room, seconds) {
advance(room, seconds);
return room.events.splice(0);
}
},
'src/core/room/way.js': ($out, $need, $part, $here) => {
Object.assign($out, { aimPaths, closestPass, drifted });
const { centerOf, reach } = $need('src/core/geometry.js');
const { RULES, speedFactor } = $need('src/core/room/rules.js');
const NO_AIM = 1e-6;
const OFF_WALL = 0.001;
const KEPT_WAY = 0.55;
const TO_MIDDLE = 0.45;
const SHORT_DASH = 0.7;
function unit(dx, dy) {
const length = Math.hypot(dx, dy);
return [dx / length, dy / length];
}
const spanFrom = (shape, body, dir) => reach(shape, [body.x + dir[0] * OFF_WALL, body.y + dir[1] * OFF_WALL], dir);
function toMiddle(shape, body) {
const center = centerOf(shape);
return unit(center[0] - body.x, center[1] - body.y);
}
function bentToMiddle(shape, body, way) {
const middle = toMiddle(shape, body);
return unit(way[0] * KEPT_WAY + middle[0] * TO_MIDDLE, way[1] * KEPT_WAY + middle[1] * TO_MIDDLE);
}
function pathFrom(shape, { who, body, ways }) {
const tries = ways.map((dir) => ({ dir, length: spanFrom(shape, body, dir) }));
const { dir, length } = tries.find((found) => found.length >= SHORT_DASH) ?? tries.at(-1);
const to = [body.x + dir[0] * length, body.y + dir[1] * length];
return { who, from: [body.x, body.y], to, dir, length, done: 0 };
}
function twinPath({ shape, twin }, way) {
const back = [-way[0], -way[1]];
return pathFrom(shape, { who: 'twin', body: twin, ways: [back, bentToMiddle(shape, twin, back), toMiddle(shape, twin)] });
}
function aimPaths(room, target) {
const { shape, hero } = room;
const spot = room.twist.spotAt(room, target);
const [toX, toY] = spot ?? target;
const length = Math.hypot(toX - hero.x, toY - hero.y);
if (length < NO_AIM) return null;
const way = unit(toX - hero.x, toY - hero.y);
const first = spot
? { who: 'hero', from: [hero.x, hero.y], to: spot, dir: way, length, done: 0 }
: pathFrom(shape, { who: 'hero', body: hero, ways: [way, bentToMiddle(shape, hero, way)] });
return room.twin ? [first, twinPath(room, first.dir)] : [first];
}
function closestPass(room, path, foe) {
if (path.done >= path.length) return Infinity;
const speed = speedFactor(room, foe) * room.heat * foe.speed;
const wx = path.dir[0] * RULES.dash - foe.dx * speed;
const wy = path.dir[1] * RULES.dash - foe.dy * speed;
const [rx, ry] = [path.from[0] - foe.x, path.from[1] - foe.y];
const closest = -(rx * wx + ry * wy) / (wx * wx + wy * wy);
const time = Math.max(0, Math.min(path.length / RULES.dash, closest));
return Math.hypot(rx + wx * time, ry + wy * time);
}
function drifted(room, foe, seconds) {
const travel = speedFactor(room, foe) * room.heat * foe.speed * seconds;
return { ...foe, x: foe.x + foe.dx * travel, y: foe.y + foe.dy * travel };
}
Object.assign($out, { SHORT_DASH });
},
'src/core/room/dash.js': ($out, $need, $part, $here) => {
Object.assign($out, { startDash, advanceDash });
const { centerOf, segmentDistance, sideOf } = $need('src/core/geometry.js');
const { dashPaths } = $need('src/core/room/aside.js');
const { settle, take } = $need('src/core/room/burst.js');
const { claim, cutPockets } = $need('src/core/room/cut.js');
const { keepInside } = $need('src/core/room/foes.js');
const { hurt } = $need('src/core/room/hurt.js');
const { isPassed, landingOf, openLine } = $need('src/core/room/powers.js');
const { RULES, UNMEASURED, livePockets, radiusOf, waitingPockets } = $need('src/core/room/rules.js');
const { squashSpiders } = $need('src/core/room/spiders.js');
const STRUCK_SEEN = 1.4;
function startDash(room, target) {
if (room.over) return false;
if (room.dash) {
room.queued = target;
return false;
}
const paths = dashPaths(room, target);
if (!paths) return false;
const places = new Map(room.foes.map((foe) => [foe.id, { x: foe.x, y: foe.y }]));
room.dash = { paths, time: 0, sliced: [], places };
for (const foe of room.foes) foe.near = UNMEASURED;
room.events.push({ type: 'dash', paths });
return true;
}
const pointOn = (path, done) => [path.from[0] + path.dir[0] * done, path.from[1] + path.dir[1] * done];
function goesThrough(room, path, foe) {
const { sliced } = room.dash;
if (sliced.includes(foe)) return true;
if (!isPassed(room, foe)) return false;
const isRule = room.twist.slices(room, foe);
if (!isRule) openLine(room, foe);
sliced.push(foe);
room.events.push({ type: 'slice', id: foe.id, x: foe.x, y: foe.y, dir: path.dir });
(isRule ? room.twist.slice : take)(room, foe);
return true;
}
function flyPath(room, path) {
const from = pointOn(path, path.done);
path.done = Math.min(path.length, room.dash.time * RULES.dash);
path.head = pointOn(path, path.done);
for (const foe of [...room.foes]) {
const gap = segmentDistance([foe.x, foe.y], { from, to: path.head });
foe.near = Math.min(foe.near, gap);
if (gap < radiusOf(foe) && !goesThrough(room, path, foe)) return foe;
}
return null;
}
function slideAway(path, shape) {
const sign = sideOf(path, centerOf(shape)) > 0 ? 1 : -1;
return [-path.dir[1] * sign, path.dir[0] * sign];
}
function moveIn({ pocket = null, shape, foes }) {
const home = pocket ?? { shape };
for (const foe of foes) foe.pocket = home;
return home;
}
function cutAlong(room, path) {
const { kept, freed } = cutPockets(livePockets(room), path);
room.pockets = [...waitingPockets(room), ...kept].map(moveIn);
return freed.map((shape) => claim(room, { shape, slide: slideAway(path, shape), burst: false }));
}
function touchDown(room, paths) {
room.dash = null;
const { lines, patch, mark, power } = landingOf(room, paths);
Object.assign(room, patch);
if (power) room.events.push(power);
for (const path of paths) Object.assign(room[path.who], { x: path.to[0], y: path.to[1] });
for (const foe of room.foes) foe.seen = Math.max(foe.seen, room.lit);
room.lit = 0;
return { lines: [...paths, ...lines], mark, power };
}
const closeTo = (room) => room.foes.filter((foe) => (
foe.near < radiusOf(foe) + RULES.near && !room.dash.sliced.includes(foe) && !room.twist.slices(room, foe)));
function land(room) {
const { paths, sliced, places } = room.dash;
const passed = closeTo(room);
const before = room.pockets;
const { lines, mark, power } = touchDown(room, paths);
room.landed = room.time;
room.cuts += 1;
const parts = lines.flatMap((line) => cutAlong(room, line));
squashSpiders(room, parts);
const gain = parts.reduce((sum, part) => sum + part.share, 0);
const smaller = room.pockets.filter((pocket) => !before.includes(pocket));
const answered = Boolean(mark ?? power) || sliced.length > 0;
room.events.push({ type: 'cut', paths, gain, parts, smaller, near: passed.map((foe) => [foe.x, foe.y]), mark, answered });
for (const foe of room.foes) keepInside(room, foe);
room.chain = 0;
settle(room, places);
}
function advanceDash(room, seconds) {
if (!room.dash) return;
room.dash.time += seconds;
let landed = true;
for (const path of room.dash.paths) {
const struck = flyPath(room, path);
if (struck) {
struck.seen = STRUCK_SEEN;
hurt(room, { x: struck.x, y: struck.y, by: struck.boss ? 'boss' : 'foe', who: path.who });
return;
}
if (path.done < path.length) landed = false;
}
if (!landed) return;
land(room);
const next = room.queued;
if (next && !room.over) {
room.queued = null;
startDash(room, next);
}
}
},
'src/core/room/aside.js': ($out, $need, $part, $here) => {
Object.assign($out, { dashPaths });
const { distance, segmentDistance } = $need('src/core/geometry.js');
const { isPassed } = $need('src/core/room/powers.js');
const { radiusOf, sizeOf } = $need('src/core/room/rules.js');
const { SHORT_DASH, aimPaths, closestPass, drifted } = $need('src/core/room/way.js');
const HIT_SLACK = 0.06;
const SEEN_ENOUGH = 0.15;
const AT_FOE = 0.74;
const LOOK = { late: 0.3, steps: 2, pause: 0.4, clear: 0.3 };
const ASIDE = { step: 2, most: 4 };
const HALF_TURN = 180;
const LOOKS = Array.from({ length: LOOK.steps + 1 }, (_, i) => (i / LOOK.steps) * LOOK.late);
const SIDESTEPS = Array.from({ length: ASIDE.most }, (_, i) => (i + 1) * ASIDE.step * (Math.PI / HALF_TURN))
.flatMap((angle) => [angle, -angle]);
const isSeen = (room, foe) => !room.spec.dark || foe.seen > SEEN_ENOUGH;
const seenFoes = (room) => room.foes.filter((foe) => isSeen(room, foe) && !isPassed(room, foe));
const foesTouched = (room, paths) => seenFoes(room)
.filter((foe) => paths.some((path) => closestPass(room, path, foe) < radiusOf(foe) + HIT_SLACK));
function longPaths(room, target) {
const paths = aimPaths(room, target);
return paths && paths[0].length >= SHORT_DASH ? paths : null;
}
function turned({ x: heroX, y: heroY }, target, angle) {
const [dx, dy] = [target[0] - heroX, target[1] - heroY];
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
return [heroX + dx * cos - dy * sin, heroY + dx * sin + dy * cos];
}
const pointsAtFoe = (room, target) => seenFoes(room).some((foe) => distance([foe.x, foe.y], target) < AT_FOE * sizeOf(foe));
function wasClear(room, paths) {
const passes = (ago) => (foe) => {
const { x: footX, y: footY } = drifted(room, foe, -ago);
return paths.every((path) => segmentDistance([footX, footY], path) >= LOOK.clear * sizeOf(foe));
};
return LOOKS.some((ago) => seenFoes(room).every(passes(ago)));
}
function dashPaths(room, target) {
const straight = longPaths(room, target);
if (!straight || !foesTouched(room, straight).length || pointsAtFoe(room, target)) return straight;
if (room.time - room.landed < LOOK.pause || !wasClear(room, straight)) return straight;
const tries = SIDESTEPS.map((angle) => longPaths(room, turned(room.hero, target, angle)));
return tries.find((paths) => paths && !foesTouched(room, paths).length) ?? straight;
}
Object.assign($out, { isSeen, foesTouched });
},
'src/core/room/aim.js': ($out, $need, $part, $here) => {
Object.assign($out, { previewAim });
const { dashPaths, foesTouched } = $need('src/core/room/aside.js');
const { burstsOf, linkedTo } = $need('src/core/room/burst.js');
const { cutAll } = $need('src/core/room/cut.js');
const { isOpened, landingOf, useOf } = $need('src/core/room/powers.js');
const { livePockets, pressureIn, radiusOf, waitingPockets } = $need('src/core/room/rules.js');
const { bitersAt, isOn } = $need('src/core/room/spiders.js');
const { closestPass, drifted } = $need('src/core/room/way.js');
const LATE_HAND = 0.2;
const MOMENT = 0.1;
const momentsUntil = (late) => Array.from({ length: Math.round(late / MOMENT) + 1 }, (_, i) => i * MOMENT);
function foesHitAfter(room, target, seconds) {
const later = { ...room, foes: room.foes.map((foe) => drifted(room, foe, seconds)) };
const paths = dashPaths(later, target);
return paths ? foesTouched(later, paths).map((foe) => foe.id) : [];
}
function foesHit(room, target, late) {
const touched = new Set(momentsUntil(late).flatMap((moment) => foesHitAfter(room, target, moment)));
return room.foes.filter((foe) => touched.has(foe.id));
}
function pressureByFoe(room, pockets) {
const byFoe = new Map();
for (const { shape, foes } of pockets) {
const value = pressureIn(room, shape, foes.length);
for (const foe of foes) byFoe.set(foe, value);
}
return byFoe;
}
const falls = (room, foe) => (room.twist.slices(room, foe) ? room.twist.fells(room, foe) : isOpened(room, foe));
const slicedBy = (room, paths) => room.foes
.filter((foe) => falls(room, foe) && paths.some((path) => closestPass(room, path, foe) < radiusOf(foe)));
function pocketsWithout(room, sliced) {
const all = livePockets(room).map(({ shape, foes }) => ({ shape, foes: foes.filter((foe) => !sliced.includes(foe)) }));
return { live: all.filter(({ foes }) => foes.length), free: all.filter(({ foes }) => !foes.length).map(({ shape }) => shape) };
}
function openingOf(room, slices) {
const taken = slices.filter((foe) => !room.twist.slices(room, foe));
return taken.length ? useOf(room, { ...taken[0], foes: taken.map(({ id }) => id) }) : null;
}
function afterCut(room, { paths, lines, patch, power }) {
const slices = slicedBy(room, paths);
const { live, free } = pocketsWithout(room, slices);
const { kept: pockets, freed: gains } = cutAll(live, [...paths, ...lines]);
const idle = !slices.length && !gains.length && pockets.length === live.length;
const used = power ?? openingOf(room, slices);
const after = { ...room, foes: room.foes.filter((foe) => !slices.includes(foe)), ...patch };
if (used) after.charge = 0;
return { slices, gains: [...free, ...gains], parts: gains, idle, pockets, after, used };
}
function bitesOf(room, { paths, parts, left }) {
return left.length ? bitersAt(room, paths[0].to).filter((spider) => !isOn(room, spider, parts)) : [];
}
function previewAim(room, target, late = LATE_HAND) {
const paths = dashPaths(room, target);
if (!paths) return null;
const { mark, ...change } = landingOf(room, paths);
const { used, ...cut } = afterCut(room, { paths, ...change });
const { after, pockets, slices } = cut;
const { bursts, left, power } = burstsOf(after, [...waitingPockets(room), ...pockets], linkedTo(room, slices));
const hits = foesHit(room, target, late);
return {
...cut, paths, mark, left, power: used ?? power, hits, bites: hits.length ? [] : bitesOf(room, { ...cut, paths, left }),
pressure: pressureByFoe(after, pockets), bursts: [...slices, ...bursts],
};
}
},
'src/view/cast/foe/rig.js': ($out, $need, $part, $here) => {
Object.assign($out, { createRig, stepRig, poseOf });
const { roomById } = $need('src/core/levels.js');
const { speedFactor } = $need('src/core/room.js');
const { createSpring, follow, hold, mix, smooth } = $need('src/view/cast/springs.js');
const { lookFor } = $need('src/view/cast/foe/kinds.js');
const { pressBy, pressPoint } = $need('src/view/cast/foe/press.js');
const { GAPS, TAILS, TIP } = $need('src/view/cast/foe/robe.js');
const { createStates, shiftOf, stepStates } = $need('src/view/cast/foe/states.js');
const REACH = 0.63;
const FULL_SPEED = 2.6;
const LEAN = { most: 0.3, rate: 16, damping: 0.75 };
const DRAG = { rate: 13, damping: 0.5 };
const TRAIL = { side: 0.2, long: 0.13, thin: 0.22, deep: 0.08, spread: 0.3, lift: 0.1, gap: 0.45, tip: 0.2, sink: 0.05 };
const WAVE = { rate: 9, slowRate: 3.4, rest: 0.035, fast: 0.025, step: 2.1, gap: 0.55 };
const BOB = { high: 0.025, rate: 2.7 };
const LOOK_RATE = 18;
const SLOW = { rate: 9, shut: 0.5 };
const RISE = { seconds: 0.3, apart: 0.07 };
const BLINK = { seconds: 0.11, shut: 0.12, gap: 3.1, idle: 0.12 };
const BUMP = 0.02;
const SQUASH = [
{ at: 0, along: 0.7, across: 1.4 }, { at: 0.02, along: 0.7, across: 1.4 }, { at: 0.09, along: 1.12, across: 0.9 },
{ at: 0.17, along: 0.95, across: 1.04 }, { at: 0.24, along: 1, across: 1 },
];
const SETTLED = SQUASH.at(-1).at;
const ARRIVE = { wait: 0.15, seconds: 0.6, high: 3, grow: 0.35 };
const PHASE = 2.4;
const pointOf = () => [0, 0];
function createRig(room, foe) {
const rig = {
room, foe, phase: foe.id * PHASE, time: 0, wave: foe.id * PHASE, way: [foe.dx, foe.dy], normal: [0, 1], since: SETTLED,
calm: false, lean: createSpring(), dragX: createSpring(), dragY: createSpring(), lookX: createSpring(foe.dx),
lookY: createSpring(foe.dy), slow: createSpring(), along: 1, across: 1, bob: 0, open: 1, risen: 0,
tip: pointOf(), tails: TAILS.map(pointOf), gaps: GAPS.map(pointOf), sway: 0,
states: createStates(room, foe), shift: pointOf(), press: null, burst: null, drop: foe.boss ? ARRIVE.high : 0, grow: 1,
bossName: foe.boss ? room.spec.twist : null,
label: foe.order === undefined ? '' : String(foe.order), sector: roomById(room.spec.id)?.sector,
};
shapeRobe(rig);
pressRobe(rig);
return rig;
}
function findBounce(rig) {
const { foe, way, normal } = rig;
const [dx, dy] = [foe.dx - way[0], foe.dy - way[1]];
const length = Math.hypot(dx, dy);
[way[0], way[1]] = [foe.dx, foe.dy];
if (length < BUMP) return;
[normal[0], normal[1]] = [dx / length, dy / length];
rig.since = -1;
}
function squash(rig, seconds) {
rig.since = rig.since < 0 ? 0 : Math.min(SETTLED, rig.since + seconds);
const next = SQUASH.findIndex(({ at }) => at > rig.since);
const to = SQUASH.at(next);
const from = next < 0 ? to : SQUASH[next - 1];
const done = next < 0 ? 1 : (rig.since - from.at) / (to.at - from.at);
rig.along = mix(from.along, to.along, done);
rig.across = mix(from.across, to.across, done);
}
function followFlight(rig, seconds) {
const { room, foe } = rig;
const factor = speedFactor(room, foe);
const pace = Math.min(1, (foe.speed * room.heat * factor) / FULL_SPEED);
follow(rig.lean, hold(foe.dx * pace, -1, 1) * LEAN.most, { ...LEAN, seconds });
follow(rig.dragX, foe.dx * pace, { ...DRAG, seconds });
follow(rig.dragY, foe.dy * pace, { ...DRAG, seconds });
follow(rig.lookX, foe.dx, { rate: LOOK_RATE, seconds });
follow(rig.lookY, foe.dy, { rate: LOOK_RATE, seconds });
follow(rig.slow, factor < 1 ? 1 : 0, { rate: SLOW.rate, seconds });
}
function eyesOpen({ since, time, phase, calm, slow, states }) {
if (states.lunge > 0) return 1;
const isIdleBlink = !calm && (time + phase) % BLINK.gap < BLINK.idle;
if (since < BLINK.seconds || isIdleBlink) return BLINK.shut;
return mix(1, SLOW.shut, slow.value);
}
function keepIn(point) {
const far = Math.hypot(point[0], point[1]);
if (far <= REACH) return;
point[0] *= REACH / far;
point[1] *= REACH / far;
}
function waveAt(rig, place) {
if (rig.calm) return 0;
const size = WAVE.rest + WAVE.fast * Math.min(1, Math.hypot(rig.dragX.value, rig.dragY.value));
return size * Math.sin(rig.wave + place * WAVE.step);
}
function placeHem(rig, point, { rest, place, share }) {
const [side, down] = [rig.dragX.value, rig.dragY.value];
const [up, dive] = [Math.max(0, -down), Math.max(0, down)];
const wave = waveAt(rig, place);
const stretch = 1 + (TRAIL.spread * dive - TRAIL.thin * up) * share;
point[0] = rest.x * stretch - side * TRAIL.side * share + wave;
point[1] = rest.y + (TRAIL.long * up - TRAIL.lift * dive) * share + wave * Math.cos(rig.wave);
keepIn(point);
}
function shapeRobe(rig) {
for (let i = 0; i < TAILS.length; i++) placeHem(rig, rig.tails[i], { rest: TAILS[i], place: i, share: 1 });
for (let i = 0; i < GAPS.length; i++) placeHem(rig, rig.gaps[i], { rest: GAPS[i], place: i + WAVE.gap, share: TRAIL.gap });
for (const gap of rig.gaps) gap[1] -= TRAIL.deep * Math.max(0, -rig.dragY.value);
rig.tip[0] = TIP.x - rig.dragX.value * TRAIL.tip;
rig.tip[1] = TIP.y + Math.abs(rig.dragY.value) * TRAIL.sink;
keepIn(rig.tip);
rig.sway = waveAt(rig, TAILS.length);
}
const leanOf = ({ lean }) => hold(lean.value, -LEAN.most, LEAN.most);
function fromPlace(rig, [left, top]) {
const { states, normal, along, across } = rig;
const [cos, sin] = [Math.cos(leanOf(rig)), Math.sin(leanOf(rig))];
const [side, low] = [left * states.size, top * states.size + rig.bob];
const [right, down] = [side * cos - low * sin, side * sin + low * cos];
const flat = (right * normal[0] + down * normal[1]) * (along - across);
const shift = shiftOf(rig, pointOf());
return [shift[0] + right * across + normal[0] * flat, shift[1] + down * across + normal[1] * flat];
}
const outlineOf = (rig) => lookFor(rig).outline(rig);
function pressRobe(rig) {
rig.press = pressBy(rig.foe, outlineOf(rig).map((point) => fromPlace(rig, point)));
}
function arrive(rig) {
const done = rig.calm ? 1 : hold((rig.time - ARRIVE.wait) / ARRIVE.seconds, 0, 1);
rig.drop = ARRIVE.high * (1 - done * done);
rig.grow = 1 + ARRIVE.grow * (1 - done);
}
const landedOf = ({ foe, time }) => (foe.boss ? time - ARRIVE.wait - ARRIVE.seconds : -1);
const risenOf = ({ foe, time }) => (foe.boss ? 1 : smooth((time - foe.id * RISE.apart) / RISE.seconds));
function stepRig(rig, seconds, { calm, waits }) {
if (seconds <= 0 || waits) return;
rig.calm = calm;
rig.time += seconds;
findBounce(rig);
squash(rig, seconds);
followFlight(rig, seconds);
rig.wave += seconds * mix(WAVE.rate, WAVE.slowRate, rig.slow.value);
rig.bob = calm ? 0 : BOB.high * Math.sin(rig.time * BOB.rate + rig.phase);
rig.risen = risenOf(rig);
if (rig.foe.boss) arrive(rig);
stepStates(rig, seconds);
shiftOf(rig, rig.shift);
rig.open = eyesOpen(rig);
shapeRobe(rig);
pressRobe(rig);
}
function inRoom(rig, offset) {
const [right, down] = pressPoint(rig, offset);
return [rig.foe.x + right, rig.foe.y + down];
}
const placeOf = (rig, point) => inRoom(rig, fromPlace(rig, point));
function poseOf(rig) {
const { foe, along, across, normal, open, risen, lookX, lookY, states } = rig;
return {
at: [foe.x, foe.y], shown: inRoom(rig, shiftOf(rig, pointOf())), size: states.size, lean: leanOf(rig),
scale: { along, across, axis: [...normal] }, tip: placeOf(rig, rig.tip), hem: rig.tails.map((point) => placeOf(rig, point)),
outline: outlineOf(rig).map((point) => placeOf(rig, point)), eyes: { open, look: [lookX.value, lookY.value] },
fold: states.fold.value, lunge: states.lunge, risen,
};
}
Object.assign($out, { leanOf, landedOf, placeOf });
},
'src/view/cast/foe/robe.js': ($out, $need, $part, $here) => {
Object.assign($out, { traceRobe });
const { mix } = $need('src/view/cast/springs.js');
const TIP = { x: 0, y: -0.61 };
const TAILS = [{ x: 0.43, y: 0.42 }, { x: 0.02, y: 0.53 }, { x: -0.43, y: 0.42 }];
const GAPS = [{ x: 0.23, y: 0.23 }, { x: -0.21, y: 0.23 }];
const CHEEK = { x: 0.33, y: -0.47 };
const NECK = { x: 0.3, y: -0.14 };
const FOLD = { x: 0.31, y: -0.03 };
const SHOULDER = { x: 0.43, y: 0.05 };
const SIDE = { x: 0.4, y: 0.23 };
const RAGGED = { along: 0.3, deep: 0.75 };
const pointsOf = (places) => places.map(({ x: left, y: top }) => [left, top]);
const REST = { tip: [TIP.x, TIP.y], tails: pointsOf(TAILS), gaps: pointsOf(GAPS), sway: 0, still: true, wave: 0, time: 0 };
function traceEdge(ctx, from, to) {
ctx.quadraticCurveTo(mix(from[0], to[0], RAGGED.along), mix(from[1], to[1], RAGGED.deep), to[0], to[1]);
}
function traceTongue(ctx, from, to) {
ctx.quadraticCurveTo(mix(to[0], from[0], RAGGED.along), mix(to[1], from[1], RAGGED.deep), to[0], to[1]);
}
function traceHem(ctx, { tails, gaps }) {
for (let i = 0; i < gaps.length; i++) {
traceEdge(ctx, tails[i], gaps[i]);
traceTongue(ctx, gaps[i], tails[i + 1]);
}
}
function traceRobe(ctx, shape) {
const { tip, tails, sway } = shape;
ctx.beginPath();
ctx.moveTo(tip[0], tip[1]);
ctx.quadraticCurveTo(CHEEK.x, CHEEK.y, NECK.x, NECK.y);
ctx.quadraticCurveTo(FOLD.x, FOLD.y, SHOULDER.x, SHOULDER.y);
ctx.quadraticCurveTo(SIDE.x + sway, SIDE.y, tails[0][0], tails[0][1]);
traceHem(ctx, shape);
ctx.quadraticCurveTo(sway - SIDE.x, SIDE.y, -SHOULDER.x, SHOULDER.y);
ctx.quadraticCurveTo(-FOLD.x, FOLD.y, -NECK.x, NECK.y);
ctx.quadraticCurveTo(-CHEEK.x, CHEEK.y, tip[0], tip[1]);
ctx.closePath();
}
const middleOf = (from, bend, to) => [(from.x + to.x) / 2 / 2 + bend.x / 2, (from.y + to.y) / 2 / 2 + bend.y / 2];
const mirrored = ({ x: left, y: top }, side) => ({ x: left * side, y: top });
function sidePoints({ tip, tails, sway }, side) {
const tail = side > 0 ? tails[0] : tails.at(-1);
const bend = mirrored(SIDE, side);
return [
middleOf({ x: tip[0], y: tip[1] }, mirrored(CHEEK, side), mirrored(NECK, side)),
[SHOULDER.x * side, SHOULDER.y],
middleOf(mirrored(SHOULDER, side), { x: bend.x + sway, y: bend.y }, { x: tail[0], y: tail[1] }),
];
}
const outlineOf = (shape) => [shape.tip, ...shape.tails, ...sidePoints(shape, 1), ...sidePoints(shape, -1)];
Object.assign($out, { TIP, TAILS, GAPS, REST, outlineOf });
},
'src/view/cast/foe/press.js': ($out, $need, $part, $here) => {
Object.assign($out, { nearWalls, pressBy, pressOf, pressPoint, pressSize });
const { sizeOf } = $need('src/core/room.js');
const { gapTo, wallsOf } = $need('src/core/walls.js');
const { hold, mix } = $need('src/view/cast/springs.js');
const MARGIN = 0.17;
const LEAST = 0.02;
const FAR = 1.1;
const GIVE = { back: 0.35, area: 0.62, boss: 0.75 };
const LAPS = 2;
const LET_GO = 0.12;
const STILL = [1, 0, 0, 1, 0, 0];
const matrix = [...STILL];
function nearWalls(foe, far) {
const near = [];
for (const wall of wallsOf(foe.pocket.shape)) {
const gap = gapTo(wall, [foe.x, foe.y]);
const free = Math.max(LEAST, gap - MARGIN, gap / 2);
if (free < far) near.push({ normal: wall.normal, free });
}
return near;
}
function farOf(points, normal) {
let far = LEAST;
for (const point of points) far = Math.max(far, -point[0] * normal[0] - point[1] * normal[1]);
return far;
}
function push(points, normal, { flat, back }) {
for (const point of points) {
const step = (point[0] * normal[0] + point[1] * normal[1]) * (flat - 1) + back;
point[0] += normal[0] * step;
point[1] += normal[1] * step;
}
}
function pressOn(body, { normal, free }) {
const far = farOf(body.outline, normal);
if (far <= free) return;
const back = (far - free) * GIVE.back;
const flat = Math.min(1, Math.max(GIVE.area / body.area, (free + back) / far));
body.area *= flat;
push(body.outline, normal, { flat, back });
push(body.frame, normal, { flat, back });
}
function sizeIn(walls, outline) {
let size = 1;
for (const { normal, free } of walls) size = Math.min(size, free / farOf(outline, normal));
return size;
}
function pressBy(foe, outline) {
const walls = nearWalls(foe, FAR * sizeOf(foe));
if (!walls.length) return null;
const [middle, right, down] = [[0, 0], [1, 0], [0, 1]];
const body = { outline, frame: [middle, right, down], area: 1 };
for (let lap = 0; lap < LAPS; lap++) for (const wall of walls) pressOn(body, wall);
const size = Math.max(foe.boss ? GIVE.boss : 0, sizeIn(walls, outline));
const stepOf = (end) => [(end[0] - middle[0]) * size, (end[1] - middle[1]) * size];
return [...stepOf(right), ...stepOf(down), middle[0] * size, middle[1] * size];
}
function heldBy({ states, burst, calm }) {
if (burst === null) return 1 - hold(states.lunge, 0, 1);
return calm ? 1 : 1 - hold(burst / LET_GO, 0, 1);
}
function pressOf(rig) {
const press = rig.press ?? STILL;
const held = heldBy(rig);
for (let i = 0; i < matrix.length; i++) matrix[i] = mix(STILL[i], press[i], held);
return matrix;
}
function pressPoint(rig, [left, top]) {
const [rightX, rightY, downX, downY, middleX, middleY] = pressOf(rig);
return [left * rightX + top * downX + middleX, left * rightY + top * downY + middleY];
}
function pressSize(rig) {
const [rightX, rightY, downX, downY] = pressOf(rig);
return Math.sqrt(Math.abs(rightX * downY - rightY * downX));
}
},
'src/view/cast/foe/kinds.js': ($out, $need, $part, $here) => {
Object.assign($out, { useKinds, useBosses, lookFor });
const { outlineOf, traceRobe } = $need('src/view/cast/foe/robe.js');
const GHOST = { trace: traceRobe, outline: outlineOf, wear: null, face: { top: 0, size: 1, hole: true } };
const kinds = [];
function useKinds(looks) {
kinds.splice(0, kinds.length, ...looks);
}
const kindOf = (sector) => kinds[sector] ?? GHOST;
const bosses = new Map();
function useBosses(looks) {
for (const [name, look] of Object.entries(looks)) bosses.set(name, look);
}
function lookFor({ bossName, sector }) {
const boss = bosses.get(bossName);
return boss && boss.ready?.() !== false ? boss : kindOf(sector);
}
Object.assign($out, { kindOf });
},
'src/view/cast/foe/draw.js': ($out, $need, $part, $here) => {
Object.assign($out, { clothsOf, lookOf, drawCloth, drawHole, useFoeFrame, useFace, drawGaze, drawFoeBody, drawFoeEyes, drawSign, drawIcon });
const { COLOURS } = $need('src/view/palette.js');
const { TURN, stroke, traceCrown } = $need('src/view/room/trace.js');
const { createRamp } = $need('src/view/cast/ink.js');
const { mix } = $need('src/view/cast/springs.js');
const { kindOf, lookFor } = $need('src/view/cast/foe/kinds.js');
const { pressOf } = $need('src/view/cast/foe/press.js');
const { leanOf } = $need('src/view/cast/foe/rig.js');
const { REST } = $need('src/view/cast/foe/robe.js');
const { isWhite } = $need('src/view/cast/foe/states.js');
const { drawArms, drawNumber } = $need('src/view/cast/foe/worn.js');
const NIGHT = '#05070d';
const HOLE = '#010206';
const TINT = 0.56;
const RIM = 0.07;
const STUNG = 0.85;
const CASING = 0.17;
const FACE = { top: -0.47, wide: 0.24, brow: -0.37, middle: -0.17, chin: -0.02, turn: 0.035 };
const EDGE = { width: 0.04, shade: 0.5 };
const CREASE = { high: 0.06, inward: 0.7, width: 0.04, shade: 0.4 };
const EYE = { apart: 0.11, high: -0.2, wide: 0.053, tall: 0.085, slant: 0.6, look: 0.055, nod: 0.035, shown: 0.5, dark: 1.9 };
const LID = { shut: 0.3, half: 0.5 };
const PUDDLE = { base: 0.46, wide: 0.5, tall: 0.14 };
const ICON = { high: 1.16, middle: 0.04, eyes: 1.3, rim: 0.09 };
const CROWN = { sits: 0.09, half: 0.3, edge: 0.12 };
const ramps = new Map();
const gaze = { left: 0, top: EYE.high, open: 1, size: 1, round: 0, apart: EYE.apart };
const STILL_EYES = { open: 1, aside: 0 };
const WIDE = { press: 0.45, lunge: 0.3, round: 0.7, lift: 0.08, apart: 0.035 };
const STRETCH = { along: 0.16, across: 0.1 };
const MOUTH = { high: 0.07, wide: 0.23, tall: 0.17, rim: 0.05, drop: 0.36, broad: 0.06, least: 0.25 };
const FANG = { apart: 0.085, half: 0.042, long: 0.11, side: 0.06, inset: 0.1 };
function clothsOf(colour) {
if (!ramps.has(colour)) ramps.set(colour, createRamp(colour, COLOURS.ice));
return ramps.get(colour);
}
function lookOf(rig, { rim, clothAt }) {
const kind = lookFor(rig);
return { rim: kind.colour ?? rim, cloth: clothAt(rig.slow.value), kind };
}
function fillCloth(ctx, cloth) {
ctx.fillStyle = NIGHT;
ctx.fill();
ctx.save();
ctx.globalAlpha *= TINT;
ctx.fillStyle = cloth;
ctx.fill();
ctx.restore();
}
function drawCloth(ctx, shape, { rim, cloth, kind }) {
kind.trace(ctx, shape);
ctx.lineJoin = 'round';
ctx.strokeStyle = COLOURS.bg;
ctx.lineWidth = CASING;
ctx.stroke();
fillCloth(ctx, cloth);
ctx.strokeStyle = rim;
ctx.lineWidth = shape === REST ? ICON.rim : RIM;
ctx.stroke();
}
function drawFaint(ctx, rim, { width, shade }) {
ctx.save();
ctx.globalAlpha *= shade;
ctx.strokeStyle = rim;
ctx.lineWidth = width;
ctx.lineCap = 'round';
ctx.stroke();
ctx.restore();
}
function drawCreases(ctx, { gaps }, rim) {
ctx.beginPath();
for (let i = 0; i < gaps.length; i++) {
const left = gaps[i][0];
ctx.moveTo(left, gaps[i][1]);
ctx.quadraticCurveTo(left, CREASE.high, left * CREASE.inward, CREASE.high);
}
drawFaint(ctx, rim, CREASE);
}
function drawHole(ctx, rim, { turn, jaw = 0 }) {
const { top, brow, middle } = FACE;
const [wide, chin] = [FACE.wide + MOUTH.broad * jaw, FACE.chin + MOUTH.drop * jaw];
ctx.beginPath();
ctx.moveTo(turn, top);
ctx.quadraticCurveTo(turn + wide, brow, turn + wide, middle);
ctx.quadraticCurveTo(turn, chin, turn - wide, middle);
ctx.quadraticCurveTo(turn - wide, brow, turn, top);
ctx.closePath();
ctx.fillStyle = HOLE;
ctx.fill();
drawFaint(ctx, rim, EDGE);
}
function drawEyes(ctx, colour = COLOURS.ink) {
const { left, top, open, size, round, apart } = gaze;
const isShut = open < LID.shut;
const tall = EYE.tall * (isShut ? open : 1) * size;
const [wide, slant] = [mix(EYE.wide, EYE.tall, round) * size, EYE.slant * (1 - round)];
const lid = isShut ? -TURN / 2 / 2 : (LID.half - open) * (TURN / 2);
ctx.fillStyle = colour;
for (let side = -1; side <= 1; side += 2) {
ctx.beginPath();
ctx.ellipse(left + side * apart, top, wide, tall, side * slant, lid, TURN / 2 - lid);
ctx.fill();
}
}
function drawPuddle(ctx, { foe, risen }, colour) {
ctx.save();
ctx.translate(foe.x, foe.y);
ctx.globalAlpha *= 1 - risen;
ctx.fillStyle = colour;
ctx.beginPath();
ctx.ellipse(0, PUDDLE.base, PUDDLE.wide, PUDDLE.tall, 0, 0, TURN);
ctx.fill();
ctx.restore();
}
function growFromHem(ctx, risen) {
ctx.translate(0, PUDDLE.base);
ctx.scale(1, risen);
ctx.translate(0, -PUDDLE.base);
}
function stretchToHero(ctx, { toHero, lunge }) {
if (!lunge) return;
const axis = Math.atan2(toHero[1], toHero[0]);
ctx.rotate(axis);
ctx.scale(1 + STRETCH.along * lunge, 1 - STRETCH.across * lunge);
ctx.rotate(-axis);
}
function comeDown(ctx, { drop, grow }) {
ctx.translate(0, -drop);
ctx.scale(grow, grow);
}
function useFoeFrame(ctx, rig) {
const { foe, normal, along, across, shift, states } = rig;
const axis = Math.atan2(normal[1], normal[0]);
ctx.translate(foe.x, foe.y);
if (rig.drop) comeDown(ctx, rig);
else if (rig.press) ctx.transform(...pressOf(rig));
ctx.translate(shift[0], shift[1]);
stretchToHero(ctx, states);
ctx.rotate(axis);
ctx.scale(along, across);
ctx.rotate(-axis);
ctx.rotate(leanOf(rig));
ctx.translate(0, rig.bob);
ctx.scale(states.size, states.size);
if (rig.risen < 1 && rig.risen > 0) growFromHem(ctx, rig.risen);
}
function traceMaw(ctx, open) {
const [wide, tall] = [MOUTH.wide * open, MOUTH.tall * open];
const top = MOUTH.high - tall / 2;
ctx.beginPath();
ctx.moveTo(-wide, top);
ctx.quadraticCurveTo(0, top - tall / 2, wide, top);
ctx.quadraticCurveTo(wide, top + tall * 2, 0, top + tall * 2);
ctx.quadraticCurveTo(-wide, top + tall * 2, -wide, top);
ctx.closePath();
}
function traceFangs(ctx, open) {
const top = MOUTH.high - (MOUTH.tall * open) / 2 - FANG.inset * FANG.apart;
const bottom = MOUTH.high + MOUTH.tall * open * (1 + 1 / 2) - FANG.inset * FANG.apart;
ctx.beginPath();
for (let side = -1; side <= 1; side += 2) {
traceFang(ctx, { left: side * FANG.apart, top, way: 1 });
traceFang(ctx, { left: side * FANG.side, top: bottom, way: -1 });
}
}
function traceFang(ctx, { left, top, way }) {
ctx.moveTo(left - FANG.half, top);
ctx.lineTo(left, top + way * FANG.long);
ctx.lineTo(left + FANG.half, top);
}
function drawMouth(ctx, rim, open) {
if (open < MOUTH.least) return;
traceMaw(ctx, open);
ctx.fillStyle = HOLE;
ctx.fill();
ctx.strokeStyle = rim;
ctx.lineWidth = MOUTH.rim;
ctx.stroke();
traceFangs(ctx, open);
ctx.fillStyle = COLOURS.ink;
ctx.fill();
}
function aimEyes({ lookX, lookY, open, states }) {
const { press, lunge } = states;
const strike = Math.max(0, lunge);
gaze.left = lookX.value * EYE.look;
gaze.top = EYE.high + lookY.value * EYE.nod - WIDE.lift * strike;
gaze.open = open;
gaze.size = 1 + WIDE.press * press + WIDE.lunge * strike;
gaze.round = Math.min(1, WIDE.round * press);
gaze.apart = EYE.apart + WIDE.apart * strike;
}
function useFace(ctx, { face }) {
ctx.translate(0, face.top);
ctx.scale(face.size, face.size);
}
function drawFace(ctx, rig, { rim, kind }) {
const strike = Math.max(0, rig.states.lunge);
ctx.save();
useFace(ctx, kind);
if (kind.face.hole) drawHole(ctx, rim, { turn: rig.lookX.value * FACE.turn, jaw: strike });
drawMouth(ctx, rim, strike);
if (rig.risen >= EYE.shown) {
aimEyes(rig);
drawEyes(ctx);
}
ctx.restore();
}
function drawRobe(ctx, rig, look) {
const { rim, kind } = look;
drawCloth(ctx, rig, look);
if (kind.wear) kind.wear(ctx, rig, rim);
else drawCreases(ctx, rig, rim);
drawArms(ctx, rim, rig.states.fold.value);
drawFace(ctx, rig, look);
}
function drawGhost(ctx, rig, look) {
const { kind } = look;
if (kind.face.eyes) {
kind.wear(ctx, rig);
kind.face.eyes(ctx, rig);
} else drawRobe(ctx, rig, look);
if (isWhite(rig)) drawStung(ctx, rig, kind);
}
function drawStung(ctx, rig, kind) {
ctx.save();
ctx.globalAlpha *= STUNG;
ctx.fillStyle = COLOURS.ink;
if (kind.flash) kind.flash(ctx, rig);
else {
kind.trace(ctx, rig);
ctx.fill();
}
ctx.restore();
}
function drawGaze(ctx, look) {
Object.assign(gaze, { apart: EYE.apart }, look);
drawEyes(ctx);
}
function drawFoeBody(ctx, rig, ink) {
if (rig.risen < 1) drawPuddle(ctx, rig, ink.rim);
if (rig.risen <= 0) return;
ctx.save();
useFoeFrame(ctx, rig);
drawGhost(ctx, rig, lookOf(rig, ink));
ctx.restore();
drawNumber(ctx, rig);
}
function drawFoeEyes(ctx, rig) {
if (rig.risen < EYE.shown) return;
ctx.save();
useFoeFrame(ctx, rig);
const kind = lookFor(rig);
if (kind.face.eyes) kind.face.eyes(ctx, rig);
else drawDarkEyes(ctx, rig, kind);
ctx.restore();
}
function drawDarkEyes(ctx, rig, kind) {
useFace(ctx, kind);
aimEyes(rig);
gaze.size *= EYE.dark;
gaze.apart *= EYE.dark;
drawEyes(ctx);
}
function drawCrown(ctx, kind, colour) {
const head = Math.min(...kind.outline(REST).map(([, top]) => top));
traceCrown(ctx, [0, head + CROWN.sits], CROWN.half);
stroke(ctx, NIGHT, CROWN.edge);
ctx.fillStyle = colour;
ctx.fill();
}
function inSmall(ctx, { at, size, sector, alpha = 1 }, draw) {
ctx.save();
ctx.globalAlpha *= alpha;
ctx.translate(at[0], at[1]);
ctx.scale(size / ICON.high, size / ICON.high);
ctx.translate(0, ICON.middle);
draw(kindOf(sector));
ctx.restore();
}
function drawSign(ctx, { paper, ...place }) {
inSmall(ctx, place, (kind) => {
kind.trace(ctx, REST);
ctx.fillStyle = COLOURS.bg;
ctx.fill();
useFace(ctx, kind);
Object.assign(gaze, { apart: EYE.apart, left: 0, top: EYE.high, open: 1, size: ICON.eyes, round: 0 });
drawEyes(ctx, paper);
});
}
function drawIcon(ctx, { colour, crown, eyes = STILL_EYES, ...place }) {
inSmall(ctx, place, (kind) => {
drawCloth(ctx, REST, { rim: colour, cloth: colour, kind });
kind.wear?.(ctx, REST, colour);
useFace(ctx, kind);
if (kind.face.hole) drawHole(ctx, colour, { turn: eyes.aside * FACE.turn });
drawGaze(ctx, { left: eyes.aside * EYE.look, top: EYE.high, open: eyes.open, size: ICON.eyes, round: 0 });
if (crown) drawCrown(ctx, kind, colour);
});
}
},
'src/view/cast/foe/worn.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawArms, drawNumber });
const { COLOURS, FONT } = $need('src/view/palette.js');
const { stroke } = $need('src/view/room/trace.js');
const { mix } = $need('src/view/cast/springs.js');
const { pressPoint, pressSize } = $need('src/view/cast/foe/press.js');
const CLOTH = '#05070d';
const SHOULDER = { top: { x: 0.37, y: -0.13 }, low: { x: 0.43, y: 0.03 } };
const CUFF = { top: { x: -0.22, y: 0 }, low: { x: -0.29, y: 0.14 }, rest: { x: 0.42, y: 0.3 } };
const BAND = { line: 0.055, tint: 0.3, cuff: 0.02 };
const NUMBER = { high: 0.56, scale: 0.0125, font: 92, edge: 18, least: 0.75 };
const cuffX = (point, side, fold) => side * mix(CUFF.rest.x, point.x, fold);
const cuffY = (point, fold) => mix(CUFF.rest.y, point.y, fold);
function traceSleeve(ctx, side, fold) {
const { top, low } = SHOULDER;
ctx.beginPath();
ctx.moveTo(side * top.x, top.y);
ctx.lineTo(cuffX(CUFF.top, side, fold), cuffY(CUFF.top, fold));
ctx.lineTo(cuffX(CUFF.low, side, fold), cuffY(CUFF.low, fold));
ctx.quadraticCurveTo(side * mix(low.x, low.x / 2, fold), low.y + BAND.cuff, side * low.x, low.y);
}
function fillSleeve(ctx, rim) {
ctx.fillStyle = CLOTH;
ctx.fill();
ctx.save();
ctx.globalAlpha *= BAND.tint;
ctx.fillStyle = rim;
ctx.fill();
ctx.restore();
}
function drawArms(ctx, rim, fold) {
if (fold <= 0) return;
ctx.save();
ctx.globalAlpha *= Math.min(1, fold);
Object.assign(ctx, { lineCap: 'round', lineJoin: 'round' });
for (let side = -1; side <= 1; side += 2) {
traceSleeve(ctx, side, fold);
fillSleeve(ctx, rim);
stroke(ctx, rim, BAND.line);
}
ctx.restore();
}
function drawNumber(ctx, rig) {
const { label, foe, shift, bob, states, risen, drop } = rig;
const alpha = risen * (1 - Math.max(0, states.lunge));
if (!label || alpha <= 0) return;
ctx.save();
ctx.globalAlpha *= alpha;
const [right, down] = pressPoint(rig, [shift[0], shift[1] + bob + NUMBER.high * states.size]);
const scale = NUMBER.scale * states.size * Math.max(NUMBER.least, pressSize(rig));
ctx.translate(foe.x + right, foe.y + down - drop);
ctx.scale(scale, scale);
Object.assign(ctx, { font: `${NUMBER.font}px ${FONT}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
ctx.strokeStyle = COLOURS.bg;
ctx.lineWidth = NUMBER.edge;
ctx.strokeText(label, 0, 0);
ctx.fillStyle = COLOURS.ink;
ctx.fillText(label, 0, 0);
ctx.restore();
}
},
'src/view/cast/ink.js': ($out, $need, $part, $here) => {
Object.assign($out, { mixColour, createRamp, addSoft, traceSoft, addBones, traceBones, drawLimb, drawTube, drawRibbon, drawShell, onlyInside });
const { COLOURS } = $need('src/view/palette.js');
const { traceShape } = $need('src/view/room/trace.js');
const { mix } = $need('src/view/cast/springs.js');
const { moved, unitOf, wayTo } = $need('src/view/cast/ways.js');
const HEX = 16;
const RAMP_STEPS = 12;
const CASED = 0.7;
const channelsOf = (colour) => colour.match(/[\da-f]{2}/gi).map((pair) => parseInt(pair, HEX));
function mixColour(from, to, done) {
const [first, second] = [channelsOf(from), channelsOf(to)];
const mixed = first.map((value, i) => Math.round(value + (second[i] - value) * done));
return `rgb(${mixed.join(',')})`;
}
function createRamp(from, to) {
const ramp = Array.from({ length: RAMP_STEPS + 1 }, (_, i) => mixColour(from, to, i / RAMP_STEPS));
return (done) => ramp[Math.round(Math.max(0, Math.min(1, done)) * RAMP_STEPS)];
}
function addSoft(ctx, points) {
const last = points.at(-1);
ctx.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
points.forEach((point, i) => {
const next = points[(i + 1) % points.length];
ctx.quadraticCurveTo(point[0], point[1], (point[0] + next[0]) / 2, (point[1] + next[1]) / 2);
});
ctx.closePath();
}
function traceSoft(ctx, points) {
ctx.beginPath();
addSoft(ctx, points);
}
function addBones(ctx, points) {
points.forEach(([left, top], i) => (i ? ctx.lineTo(left, top) : ctx.moveTo(left, top)));
}
function traceBones(ctx, points) {
ctx.beginPath();
addBones(ctx, points);
}
function addWedge(ctx, [from, to], wide) {
const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
const length = Math.hypot(dx, dy) || 1;
const [nx, ny] = [-dy / length / 2, dx / length / 2];
ctx.moveTo(from[0] + nx * wide[0], from[1] + ny * wide[0]);
ctx.lineTo(to[0] + nx * wide[1], to[1] + ny * wide[1]);
ctx.lineTo(to[0] - nx * wide[1], to[1] - ny * wide[1]);
ctx.lineTo(from[0] - nx * wide[0], from[1] - ny * wide[0]);
ctx.closePath();
}
function drawCasing(ctx, joints, width) {
const [before, tip] = [joints[joints.length - 2], joints.at(-1)];
const end = [before[0] + (tip[0] - before[0]) * CASED, before[1] + (tip[1] - before[1]) * CASED];
Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: COLOURS.bg, lineWidth: width });
traceBones(ctx, [...joints.slice(0, -1), end]);
ctx.stroke();
}
function drawLimb(ctx, joints, { widths, colour, casing }) {
if (casing) drawCasing(ctx, joints, widths[1] + casing);
ctx.fillStyle = colour;
ctx.beginPath();
for (let i = 1; i < joints.length; i++) addWedge(ctx, [joints[i - 1], joints[i]], [widths[i - 1], widths[i]]);
ctx.fill();
}
function drawTube(ctx, joints, { width, colour, casing }) {
if (casing) drawCasing(ctx, joints, width + casing);
Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: colour, lineWidth: width });
traceBones(ctx, joints);
ctx.stroke();
}
function edgeOf(points, { root, tip }, side) {
const last = points.length - 1;
return points.map((point, i) => {
const [dx, dy] = unitOf(wayTo(points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]));
return moved(point, [-dy, dx], (side * mix(root, tip, i / last)) / 2);
});
}
function drawRibbon(ctx, points, look) {
const [left, right] = [edgeOf(points, look, 1), edgeOf(points, look, -1).reverse()];
traceSoft(ctx, [left[0], ...left, left.at(-1), right[0], ...right, right.at(-1)]);
ctx.fillStyle = look.colour;
ctx.fill();
}
function drawShell(ctx, { shell, rim, width }) {
Object.assign(ctx, { fillStyle: shell, strokeStyle: rim, lineWidth: width, lineJoin: 'round' });
ctx.fill();
ctx.stroke();
}
function onlyInside(ctx, shape, draw) {
ctx.save();
traceShape(ctx, shape);
ctx.clip();
draw();
ctx.restore();
}
const useBodyFrame = (ctx, { at, way, up }) => ctx.transform(way[0], way[1], up[0], up[1], at[0], at[1]);
Object.assign($out, { useBodyFrame });
},
'src/view/cast/ways.js': ($out, $need, $part, $here) => {
Object.assign($out, { turnWay, unitOf });
const wayTo = (from, to) => [to[0] - from[0], to[1] - from[1]];
const moved = (point, way, far) => [point[0] + way[0] * far, point[1] + way[1] * far];
const angleOf = ([dx, dy]) => Math.atan2(dy, dx);
function turnWay([dx, dy], angle) {
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
return [dx * cos - dy * sin, dx * sin + dy * cos];
}
const along = (way, axis) => way[0] * axis[0] + way[1] * axis[1];
function unitOf(way, other = [1, 0]) {
const length = Math.hypot(...way);
return length > 0 ? [way[0] / length, way[1] / length] : other;
}
Object.assign($out, { wayTo, moved, angleOf, along });
},
'src/view/cast/foe/burst.js': ($out, $need, $part, $here) => {
Object.assign($out, { stepBurst, drawBurst, burstPoseOf });
const { COLOURS } = $need('src/view/palette.js');
const { TURN } = $need('src/view/room/trace.js');
const { hold, mix } = $need('src/view/cast/springs.js');
const { drawCloth, drawGaze, drawHole, lookOf, useFace, useFoeFrame } = $need('src/view/cast/foe/draw.js');
const { placeOf } = $need('src/view/cast/foe/rig.js');
const WHITE = { until: 0.03, grow: 1.12 };
const TEAR = { seconds: 0.4, far: 0.85, spin: 3.4, shrink: 0.55, calm: 0.2 };
const EYES = { hold: 0.24, pop: 0.12, size: 1.2, lift: 0.07, high: -0.2, apart: 0.15, calmHold: 0.19, calmPop: 0.06 };
const PUPIL = 0.036;
const SPARK = { reach: 0.2, core: 0.07, width: 0.055 };
const HUB = { x: 0.02, y: 0.02 };
const RAY = { inner: 0.27, outer: 1.2, middle: 0.36 };
const RAYS = [
{ at: -0.25, kink: 0.06 }, { at: -0.04, kink: -0.07 }, { at: 0.13, kink: 0.05 }, { at: 0.26, kink: -0.04 },
{ at: 0.38, kink: 0.07 }, { at: 0.54, kink: -0.06 },
];
const EDGE = 0.04;
const BOSS_PACE = 0.55;
const BOSS_TEAR = { shrink: 0.12, fade: 4 };
const fromHub = (turns, reach) => [HUB.x + Math.cos(turns * TURN) * reach, HUB.y + Math.sin(turns * TURN) * reach];
function pieceOf({ at, kink }, i) {
const next = RAYS[(i + 1) % RAYS.length];
const end = next.at > at ? next.at : next.at + 1;
const middle = (at + end) / 2;
const corners = [
[HUB.x, HUB.y], fromHub(at + kink, RAY.inner), fromHub(at, RAY.outer), fromHub(middle, RAY.outer),
fromHub(end, RAY.outer), fromHub(end + next.kink, RAY.inner),
];
const way = [Math.cos(middle * TURN), Math.sin(middle * TURN)];
return { corners, way, centre: fromHub(middle, RAY.middle), sense: i % 2 ? -1 : 1 };
}
const PIECES = RAYS.map(pieceOf);
const eyesOf = ({ calm }) => (calm ? { held: EYES.calmHold, pop: EYES.calmPop } : { held: EYES.hold, pop: EYES.pop });
function endOf(rig) {
const { held, pop } = eyesOf(rig);
return Math.max(held + pop, rig.calm ? TEAR.calm : WHITE.until + TEAR.seconds);
}
const showsBurst = (rig) => rig.burst !== null && rig.burst < endOf(rig);
function stepBurst(rig, seconds, { calm }) {
if (rig.burst === null) {
Object.assign(rig, { burst: 0, calm });
return;
}
rig.burst += Math.max(0, seconds) * (rig.foe.boss ? BOSS_PACE : 1);
}
function tornAt({ burst, calm }) {
return calm ? hold(burst / TEAR.calm, 0, 1) : hold((burst - WHITE.until) / TEAR.seconds, 0, 1);
}
function flightOf({ calm, foe }, torn) {
const far = calm ? 0 : TEAR.far * (1 - (1 - torn) ** 2);
const { shrink, fade } = foe.boss ? BOSS_TEAR : { shrink: TEAR.shrink, fade: 2 };
return { far, spin: calm ? 0 : TEAR.spin * torn, size: calm ? 1 : 1 - shrink * torn, alpha: 1 - torn ** fade };
}
function tracePiece(ctx, { corners }) {
ctx.beginPath();
ctx.moveTo(corners[0][0], corners[0][1]);
for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i][0], corners[i][1]);
ctx.closePath();
}
function drawPiece(ctx, rig, { piece, look }) {
const { rim, kind } = look;
tracePiece(ctx, piece);
ctx.clip();
if (kind.face.eyes) kind.wear(ctx, rig);
else drawCloth(ctx, rig, look);
if (kind.face.hole) drawHole(ctx, rim, { turn: 0 });
kind.trace(ctx, rig);
ctx.clip();
tracePiece(ctx, piece);
ctx.strokeStyle = rim;
ctx.lineWidth = EDGE * 2;
ctx.stroke();
}
function drawPieces(ctx, rig, look) {
const torn = tornAt(rig);
if (torn >= 1) return;
const { far, spin, size, alpha } = flightOf(rig, torn);
for (const piece of PIECES) {
const { way, centre, sense } = piece;
ctx.save();
ctx.globalAlpha *= alpha;
ctx.translate(centre[0] + way[0] * far, centre[1] + way[1] * far);
ctx.rotate(spin * sense);
ctx.scale(size, size);
ctx.translate(-centre[0], -centre[1]);
drawPiece(ctx, rig, { piece, look });
ctx.restore();
}
}
function drawWhite(ctx, rig, { kind }) {
ctx.scale(WHITE.grow, WHITE.grow);
kind.trace(ctx, rig);
ctx.fillStyle = COLOURS.ink;
ctx.strokeStyle = COLOURS.ink;
ctx.lineWidth = EDGE * 2;
ctx.fill();
ctx.stroke();
}
function traceSpark(ctx, left, done) {
const reach = SPARK.reach * mix(1 / 2, 1, done);
const core = SPARK.core * (1 - done);
ctx.moveTo(left - reach, EYES.high);
ctx.quadraticCurveTo(left - core, EYES.high - core, left, EYES.high - reach);
ctx.quadraticCurveTo(left + core, EYES.high - core, left + reach, EYES.high);
ctx.quadraticCurveTo(left + core, EYES.high + core, left, EYES.high + reach);
ctx.quadraticCurveTo(left - core, EYES.high + core, left - reach, EYES.high);
}
function drawSparks(ctx, done, rim) {
ctx.globalAlpha *= 1 - done * done;
ctx.beginPath();
traceSpark(ctx, -EYES.apart - SPARK.reach * done, done);
traceSpark(ctx, EYES.apart + SPARK.reach * done, done);
ctx.strokeStyle = rim;
ctx.lineWidth = SPARK.width;
ctx.stroke();
ctx.fillStyle = COLOURS.ink;
ctx.fill();
}
function drawStare(ctx) {
drawGaze(ctx, { left: 0, top: EYES.high, open: 1, size: EYES.size, round: 1, apart: EYES.apart });
ctx.fillStyle = COLOURS.bg;
ctx.beginPath();
for (let side = -1; side <= 1; side += 2) {
ctx.moveTo(side * EYES.apart + PUPIL, EYES.high);
ctx.arc(side * EYES.apart, EYES.high, PUPIL, 0, TURN);
}
ctx.fill();
}
function drawLastEyes(ctx, rig, { rim, kind }) {
const { held, pop } = eyesOf(rig);
if (rig.burst >= held + pop) return;
const rise = rig.calm ? 0 : EYES.lift * hold(rig.burst / held, 0, 1);
ctx.translate(0, -rise);
useFace(ctx, kind);
if (rig.burst < held) drawStare(ctx);
else drawSparks(ctx, hold((rig.burst - held) / pop, 0, 1), rim);
}
function drawBurst(ctx, rig, ink) {
if (!showsBurst(rig)) return;
const look = lookOf(rig, ink);
ctx.save();
useFoeFrame(ctx, rig);
if (rig.burst < WHITE.until && !rig.calm) drawWhite(ctx, rig, look);
else {
drawPieces(ctx, rig, look);
drawLastEyes(ctx, rig, look);
}
ctx.restore();
}
function burstPoseOf(rig) {
const { foe, burst } = rig;
const torn = tornAt(rig);
const { far, alpha } = flightOf(rig, torn);
const pieces = PIECES.map(({ way, centre }) => ({
at: placeOf(rig, [centre[0] + way[0] * far, centre[1] + way[1] * far]), alpha: torn >= 1 ? 0 : alpha,
}));
const { held, pop } = eyesOf(rig);
const eyes = { alpha: hold((held + pop - burst) / pop, 0, 1) };
return { at: [foe.x, foe.y], burst, middle: placeOf(rig, [0, 0]), pieces, eyes };
}
Object.assign($out, { showsBurst });
},
'src/view/scene/layers.js': ($out, $need, $part, $here) => {
Object.assign($out, { darken, drawStage, dimBoard, drawLayers });
const { wordScale } = $need('src/view/layout.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { layerShare } = $need('src/view/scene/board-blend.js');
const MOST_PIXELS = 4000;
const DIM = { board: 0.62, layer: 0.86, world: 1 };
const SHADE = { top: 84, step: 8, steps: 5, alpha: 0.35 };
function shade({ stage, ctx }, alpha, boxes) {
stage.usePixels();
ctx.globalAlpha = alpha;
ctx.fillStyle = COLOURS.bg;
if (stage.world) ctx.globalCompositeOperation = 'destination-out';
for (const height of boxes) ctx.fillRect(0, 0, stage.size.width, height);
ctx.globalCompositeOperation = 'source-over';
ctx.globalAlpha = 1;
}
function darken(pen, alpha) {
if (alpha > 0) shade(pen, alpha, [pen.stage.size.height]);
}
function shadeTop(pen, part) {
if (part <= 0) return;
const scale = wordScale(pen.stage.size);
const boxes = Array.from({ length: SHADE.steps }, (_, i) => pen.edges.top + (SHADE.top + i * SHADE.step) * scale);
shade(pen, SHADE.alpha * part, boxes);
}
function drawEffects({ stage, effects }) {
stage.ctx.save();
effects.draw(stage);
stage.ctx.restore();
}
function lookOf(pen, layer) {
const { state, time } = pen;
const { run, mode, board } = state;
const isLive = layer === run.layers.at(-1) && mode === 'room';
return {
colour: sectorColour(run.sector),
live: isLive,
behindHero: isLive ? () => drawEffects(pen) : null,
flying: mode === 'flight',
aim: state.aim,
lock: layer.last && run.locked && !board.solved.includes(run.id),
time,
};
}
function drawLayer(pen, layer) {
const { stage, ctx, state } = pen;
const next = state.run.layers[layer.index + 1];
const passed = next ? pen.passed(layer, next) : 0;
if (stage.useFrame(layer.frame) > MOST_PIXELS || (stage.world && passed >= 1)) return;
ctx.save();
if (layer.grow < 1 && !pen.calm) ctx.scale(layer.grow, layer.grow);
pen.view.draw(layer, lookOf(pen, layer));
ctx.restore();
if (passed) darken(pen, (stage.world ? DIM.world : DIM.layer) * passed);
}
function drawStage({ stage, state: { run }, view }) {
if (!run) return;
const layer = run.layers.at(-1);
stage.useFrame(layer.frame);
view.stage(layer, { colour: sectorColour(run.sector) });
}
function dimBoard(pen) {
const { run } = pen.state;
if (run) darken(pen, (pen.stage.world ? DIM.world : DIM.board) * pen.passed(null, run.layers[0]));
}
function drawLayers(pen) {
const { run, flight } = pen.state;
if (!run) return;
pen.group(layerShare(flight), (ctx) => {
const lent = { ...pen, ctx };
const live = run.layers.at(-1);
const outer = run.layers[run.layers.length - 2];
for (const layer of run.layers) {
if (layer === live && outer) shadeTop(lent, pen.passed(outer, live));
drawLayer(lent, layer);
}
});
}
},
'src/view/scene/board-blend.js': ($out, $need, $part, $here) => {
Object.assign($out, { layerShare, createGroup });
const { smooth } = $need('src/view/cast/springs.js');
const BLEND = 0.2;
function layerShare(flight) {
if (flight?.kind !== 'dive' && flight?.kind !== 'out') return 1;
if (flight.kind === 'out' && flight.from?.view === 'layer') return smooth(1 - flight.elapsed / flight.seconds);
const done = flight.kind === 'dive' ? flight.elapsed : flight.seconds - flight.elapsed;
return smooth(done / Math.min(BLEND, flight.seconds));
}
function emptied(sheet, { width, height }) {
if (sheet.canvas.width !== width || sheet.canvas.height !== height) Object.assign(sheet.canvas, { width, height });
sheet.ctx.setTransform(1, 0, 0, 1, 0, 0);
sheet.ctx.clearRect(0, 0, width, height);
}
function layOver(main, canvas, alpha) {
main.save();
main.setTransform(1, 0, 0, 1, 0, 0);
main.globalAlpha = alpha;
main.drawImage(canvas, 0, 0);
main.globalAlpha = 1;
main.restore();
}
function createSheet(win) {
const canvas = win.document.createElement('canvas');
return { canvas, ctx: canvas.getContext('2d') };
}
function drawAside(stage, sheet, draw) {
const main = stage.ctx;
emptied(sheet, main.canvas);
stage.ctx = sheet.ctx;
try {
draw(sheet.ctx);
} finally {
stage.ctx = main;
}
}
function createGroup({ stage, win }) {
let sheet = null;
return (alpha, draw) => {
if (alpha <= 0) return;
if (alpha >= 1) {
draw(stage.ctx);
return;
}
sheet ??= createSheet(win);
drawAside(stage, sheet, draw);
layOver(stage.ctx, sheet.canvas, alpha);
};
}
Object.assign($out, { BLEND });
},
'src/view/scene/hud.js': ($out, $need, $part, $here) => {
Object.assign($out, { createHud });
const { smooth } = $need('src/view/cast/springs.js');
const { COLOURS, FONT, sectorColour } = $need('src/view/palette.js');
const { boardness, countLayout, drawCount } = $need('src/view/scene/hud-count.js');
const { drawFoes, foeRow } = $need('src/view/scene/hud-foes.js');
const { drawHearts, heartRow, heartsOf } = $need('src/view/scene/hud-hearts.js');
const { HUD_SECONDS, createHudMotion } = $need('src/view/scene/hud-motion.js');
const { clamp, drawLarge, line, outline, paint, write } = $need('src/view/scene/pen.js');
const WORDMARK = 'HACK://OVERFLOW';
const ROW = { top: 34, left: 20, right: 20 };
const SLIDE = { rise: 80 };
const SHEETS = { below: 22, gap: 15, wide: 6, high: 3.5, live: 1.3, line: 1.5 };
const PULSE = { swell: 1, reach: 2.6, width: 1.5 };
const WORDS = { size: 16, beside: 8, under: 16, inset: 12, comes: 6, goes: 4 };
const ARRIVED = 0.02;
const MARK = { size: 30, above: 34, least: 78, clear: 10, wide: 0.8, line: 62 };
const RESTART = {
radius: 20, width: 4, from: -1.2, sweep: 5.2, seconds: 0.85, after: 0.2, fade: 0.2, alpha: 0.85, clear: 70, apart: 2.8,
};
const ARROW = { front: 7, back: 6, side: 4 };
function traceSheet(ctx, [left, top], part) {
const [wide, high] = [SHEETS.wide * part, SHEETS.high * part];
outline(ctx, [[left - wide, top], [left, top - high], [left + wide, top], [left, top + high]]);
}
function emptySheet(ctx, at) {
traceSheet(ctx, at, 1);
line(ctx, { colour: COLOURS.dim, width: SHEETS.line });
}
function pulseOf({ pulse }, index) {
if (pulse?.index !== index || pulse.age >= HUD_SECONDS.pulse) return 0;
return Math.sin((pulse.age / HUD_SECONDS.pulse) * Math.PI);
}
function paintWon(ctx, at, { motion, index }) {
const colour = sectorColour(motion.run.sector);
const swell = pulseOf(motion, index);
traceSheet(ctx, at, 1 + PULSE.swell * swell);
paint(ctx, colour);
if (!swell) return;
const done = motion.pulse.age / HUD_SECONDS.pulse;
traceSheet(ctx, at, 1 + PULSE.reach * smooth(done));
line(ctx, { colour, width: PULSE.width, alpha: 1 - done });
}
function paintSheet(ctx, place, { motion, index }) {
const { live, dot } = motion;
const at = place(index);
if (index < live) return paintWon(ctx, at, { motion, index });
if (index > live) return emptySheet(ctx, at);
if (Math.abs(dot.value - live) > ARRIVED) emptySheet(ctx, at);
traceSheet(ctx, place(dot.value), SHEETS.live);
return paint(ctx, COLOURS.ink);
}
function shownFor({ since, calm }, seconds) {
if (since >= seconds) return 0;
return calm ? 1 : clamp(Math.min(since * WORDS.comes, (seconds - since) * WORDS.goes));
}
function fadedWords(ctx, text, { shown, ...look }) {
if (!shown) return;
ctx.globalAlpha = shown;
write(ctx, text, { size: WORDS.size, colour: COLOURS.ink, ...look });
ctx.globalAlpha = 1;
}
const canSay = ({ state }, { arrived }) => arrived && !state.legend;
function drawDepth(pen, motion, middle) {
const { ctx, edges } = pen;
const { run: { depth }, layer } = motion;
if (depth < 2) return;
const text = `LAYER ${layer.index + 1} OF ${depth}`;
const shown = canSay(pen, motion) ? shownFor(motion, HUD_SECONDS.layerWords) : 0;
ctx.font = `${WORDS.size}px ${FONT}`;
const aside = smooth(shown) * (WORDS.beside + ctx.measureText(text).width) / 2;
const top = edges.top + ROW.top + SHEETS.below;
const place = (index) => [middle - aside + (index - (depth - 1) / 2) * SHEETS.gap, top];
for (let index = 0; index < depth; index += 1) paintSheet(ctx, place, { motion, index });
fadedWords(ctx, text, { shown, at: [middle - aside + (depth * SHEETS.gap) / 2 + WORDS.beside, top], align: 'left' });
}
function drawHealed(pen, motion) {
if (!motion.layer.healed || !canSay(pen, motion)) return;
const { ctx, edges } = pen;
const at = [edges.left + WORDS.inset, edges.top + ROW.top + heartRow(pen.stage).size + WORDS.under];
const shown = shownFor(motion, HUD_SECONDS.healedWords);
fadedWords(ctx, `${heartsOf(motion.layer)} LIVES AGAIN`, { shown, at, align: 'left' });
}
function drawRow(pen, motion, right) {
if (!motion.presence && !motion.shows) return;
const { ctx, edges } = pen;
const row = foeRow(pen, motion.layer, right);
ctx.save();
ctx.translate(0, (smooth(motion.presence) - 1) * (edges.top + SLIDE.rise));
drawHearts(pen, motion, ROW.top);
drawFoes(pen, motion, { row, top: ROW.top });
drawDepth(pen, motion, row.middle);
drawHealed(pen, motion);
ctx.restore();
}
function signSpot(stage, { frame, room }, radius) {
const clear = Math.max(RESTART.clear, radius * RESTART.apart);
const [left, top] = stage.pixelOf(frame, [0, 0]);
const hero = stage.pixelOf(frame, [room.hero.x, room.hero.y]);
const [across, down] = [left - hero[0], top - hero[1]];
const gap = Math.hypot(across, down);
if (gap >= clear) return [left, top];
if (!gap) return [left, top + clear];
return [hero[0] + (across / gap) * clear, hero[1] + (down / gap) * clear];
}
function traceArrowTip(ctx, [left, top], part) {
ctx.beginPath();
ctx.moveTo(left + ARROW.front * part, top);
ctx.lineTo(left - ARROW.back * part, top - ARROW.back * part);
ctx.lineTo(left - ARROW.side * part, top + ARROW.front * part);
}
function drawSign(ctx, [left, top], { since, calm, radius }) {
const shown = calm ? 1 : clamp((since - RESTART.after) / RESTART.fade);
if (!shown) return;
const alpha = shown * RESTART.alpha;
const angle = RESTART.from + (calm ? 1 : clamp(since / RESTART.seconds)) * RESTART.sweep;
const part = radius / RESTART.radius;
ctx.beginPath();
ctx.arc(left, top, radius, RESTART.from, angle);
line(ctx, { colour: COLOURS.ink, width: RESTART.width * part, alpha });
traceArrowTip(ctx, [left + Math.cos(angle) * radius, top + Math.sin(angle) * radius], part);
paint(ctx, COLOURS.ink, alpha);
}
function drawRestart({ ctx, stage, calm, state }) {
if (state.mode !== 'room') return;
const layer = state.run.layers.at(-1);
if (layer.room.over !== 'lost') return;
const radius = Math.max(RESTART.radius, layer.frame.k * stage.camera.s);
drawSign(ctx, signSpot(stage, layer, radius), { since: layer.since, calm, radius });
}
function tallMark({ ctx, stage, scale, edges, roomBox }) {
const { width, height } = stage.size;
if (scale > 1 || height <= width) return null;
ctx.font = `${MARK.size}px ${FONT}`;
const size = (MARK.size * MARK.wide * width) / ctx.measureText(WORDMARK).width;
const top = edges.top + MARK.line;
if (roomBox.top - top < size) return null;
return { size, at: [edges.middle, (top + roomBox.top) / 2], align: 'center' };
}
function firstMark({ edges, roomBox }) {
const top = Math.max(edges.top + MARK.least, roomBox.top - MARK.above);
if (roomBox.top - top >= MARK.clear) return { at: [edges.middle, top], align: 'center' };
return { at: [edges.right - ROW.right, edges.top + ROW.top], align: 'right' };
}
function writeMark(ctx, { shown, at, align, size = MARK.size }) {
if (!shown) return;
ctx.globalAlpha = shown;
write(ctx, WORDMARK, { size, colour: COLOURS.teal, at, align });
ctx.globalAlpha = 1;
}
function drawWordmark(pen, { title }) {
const { ctx, state, edges, roomBox } = pen;
writeMark(ctx, { shown: boardness(state), at: [edges.left + ROW.left, edges.top + ROW.top] });
if (roomBox) writeMark(ctx, { shown: title, ...(tallMark(pen) ?? firstMark(pen)) });
}
function drawLine(pen, motion) {
const count = countLayout(pen, motion, ROW);
drawRow(pen, motion, count.left);
drawCount(pen, motion, count);
drawWordmark(pen, motion);
}
function drawHud(pen, motion) {
motion.watch(pen.state);
drawLarge(pen, (large) => drawLine(large, motion));
drawRestart(pen);
}
function createHud(calm) {
const motion = createHudMotion(calm);
return { step: motion.step, draw: (pen) => drawHud(pen, motion) };
}
},
'src/view/scene/hud-motion.js': ($out, $need, $part, $here) => {
Object.assign($out, { createHudMotion });
const { createSpring, follow, hold } = $need('src/view/cast/springs.js');
const { CLICK } = $need('src/view/scene/board-open.js');
const HUD_SECONDS = {
fall: 0.55, fill: 0.45, stagger: 0.06, pop: 0.3, slide: 0.25, pulse: 0.4, roll: 0.35, nextDigit: 0.08,
refill: 0.4, layerWords: 2.6, healedWords: 2.6,
};
const DOT_SPRING = { rate: 16, damping: 0.65 };
const ROLL_END = HUD_SECONDS.roll + HUD_SECONDS.nextDigit;
const heartsShown = ({ spec, room }) => (spec.free ? 0 : room.hearts);
const aliveIn = (room) => new Set(room.foes.map((foe) => foe.id));
const waitingIn = (room) => new Set(room.stock.map((foe) => foe.id));
function showsRow({ mode, flight }) {
return mode === 'room' || (mode === 'flight' && flight.kind === 'deeper');
}
function adopt(row, layer) {
const { room } = layer;
Object.assign(row, { layer, room, hearts: heartsShown(layer), alive: aliveIn(room), waiting: waitingIn(room), live: layer.index, since: 0 });
row.falls.clear();
row.fills.clear();
row.pops.clear();
row.comes.clear();
}
function startRun(row, run) {
adopt(row, run.layers.at(-1));
row.run = run;
row.dot = createSpring(row.live);
row.pulse = null;
}
function startRoom(row, layer) {
const [held, live] = [row.hearts, row.live];
adopt(row, layer);
if (row.calm) return;
const wait = row.live > live ? HUD_SECONDS.refill : 0;
for (let i = held; i < row.hearts; i += 1) row.fills.set(i, (held - i) * HUD_SECONDS.stagger - wait);
if (row.live > live) row.pulse = { index: live, age: 0 };
}
function loseHearts(row, hearts) {
if (!row.calm) {
for (let i = hearts; i < row.hearts; i += 1) row.falls.set(i, 0);
}
row.hearts = hearts;
}
function burstFoes(row, room) {
const [alive, waiting] = [aliveIn(room), waitingIn(room)];
for (const id of row.calm ? [] : [...row.alive, ...row.waiting]) {
if (alive.has(id) && row.waiting.has(id)) row.comes.set(id, 0);
else if (!alive.has(id) && !waiting.has(id)) row.pops.set(id, 0);
}
Object.assign(row, { alive, waiting });
}
function watchRoom(row, run) {
if (run !== row.run) return startRun(row, run);
const layer = run.layers.at(-1);
if (layer.room !== row.room) return startRoom(row, layer);
if (heartsShown(layer) !== row.hearts) loseHearts(row, heartsShown(layer));
return burstFoes(row, layer.room);
}
function watchRow(row, state) {
row.shows = Boolean(state.run) && showsRow(state);
row.arrived = state.mode === 'room';
if (state.run) watchRoom(row, state.run);
if (row.calm || row.presence === null) row.presence = Number(row.shows);
if (row.calm && state.run) row.dot.value = row.live;
}
function watchCount(motion, { mode, board }) {
const { count } = motion;
const solved = board.solved.length;
const onBoard = mode === 'board' || mode === 'ending';
if (count.shown === null) count.shown = solved;
if (solved === count.shown || !onBoard) return;
const first = !count.shown;
const from = first ? solved : count.shown;
Object.assign(count, { from, first, shown: solved, age: motion.calm ? ROLL_END : -CLICK });
}
function ageAll(ages, seconds, most) {
for (const [key, age] of ages) {
if (age + seconds >= most) ages.delete(key);
else ages.set(key, age + seconds);
}
}
function watchTitle(motion, { newcomer, run }) {
motion.titled = Boolean(newcomer) && !run?.cuts;
if (motion.calm || motion.title === null) motion.title = Number(motion.titled);
}
function advance(motion, seconds) {
const step = seconds / HUD_SECONDS.slide;
motion.presence = hold(motion.presence + (motion.shows ? step : -step), 0, 1);
motion.title = hold(motion.title + (motion.titled ? step : -step), 0, 1);
ageAll(motion.falls, seconds, HUD_SECONDS.fall);
ageAll(motion.fills, seconds, HUD_SECONDS.fill);
ageAll(motion.pops, seconds, HUD_SECONDS.pop);
ageAll(motion.comes, seconds, HUD_SECONDS.pop);
if (motion.dot) follow(motion.dot, motion.live, { ...DOT_SPRING, seconds });
if (motion.pulse) motion.pulse.age += seconds;
motion.count.age += seconds;
motion.time += seconds;
if (motion.arrived) motion.since += seconds;
}
function createHudMotion(calm) {
const motion = {
calm, run: null, layer: null, room: null, hearts: 0, alive: new Set(), waiting: new Set(), live: 0, dot: null, pulse: null,
shows: false, arrived: false, since: 0, presence: null, titled: false, title: null, time: 0,
falls: new Map(), fills: new Map(), pops: new Map(), comes: new Map(),
count: { shown: null, from: null, first: false, age: ROLL_END },
};
motion.watch = (state) => {
watchRow(motion, state);
watchCount(motion, state);
watchTitle(motion, state);
};
motion.step = (seconds, state) => {
motion.watch(state);
advance(motion, seconds);
};
return motion;
}
const isCounted = ({ shown, first, age }) => shown > 0 && !(first && age < 0);
const isRolling = (count) => count.age < ROLL_END;
Object.assign($out, { HUD_SECONDS, isCounted, isRolling });
},
'src/view/scene/board-open.js': ($out, $need, $part, $here) => {
Object.assign($out, { createOpening });
const { roomById } = $need('src/core/levels.js');
const { hold, mix, smooth } = $need('src/view/cast/springs.js');
const { sectorColour } = $need('src/view/palette.js');
const { iconScale, lockPlace } = $need('src/view/scene/icons.js');
const CLICK = 0.12;
const DONE = 0.82;
const SQUASH = { from: CLICK, seconds: 0.14, wide: 0.28, flat: 0.24 };
const DROP = { from: 0.54, seconds: 0.26, down: 34, side: 5, tilt: 0.7, back: 7 };
const LIGHT = { from: 0.6, seconds: 0.22 };
const LOCK = { size: 12, big: 17 };
const partOf = (age, { from, seconds }) => hold((age - from) / seconds, 0, 1);
function squash(ctx, age) {
const pressed = Math.sin(partOf(age, SQUASH) * Math.PI);
ctx.scale(1 + SQUASH.wide * pressed, 1 - SQUASH.flat * pressed);
}
function fallOf(age) {
const done = partOf(age, DROP);
return {
x: DROP.side * done, y: DROP.down * done * done - DROP.back * Math.sin(done * Math.PI),
tilt: DROP.tilt * done, alpha: 1 - done * done,
};
}
function drawShow(pen, room, age) {
const { ctx } = pen;
const { pixel } = iconScale(pen, room);
const rest = mix(LOCK.size, LOCK.big, smooth(age / CLICK)) * pixel;
const { size, lift, alpha } = lockPlace(pen, room, rest);
const fall = fallOf(age);
if (alpha * fall.alpha <= 0) return;
ctx.save();
ctx.globalAlpha = alpha * fall.alpha;
ctx.translate(fall.x * pixel, fall.y * pixel - lift);
ctx.rotate(fall.tilt);
squash(ctx, age);
pen.view.padlock([0, 0], { size, colour: sectorColour(room.sector), open: 1 });
ctx.restore();
}
function stepShow(show, seconds, state) {
if (show.held?.age == null) return;
const before = show.held.age;
show.held.age += seconds;
if (before < CLICK && show.held.age >= CLICK) show.held.burst();
if (show.held.age >= DONE || state.run) show.held = null;
}
function unlock(show, burst, calm) {
if (calm || !show.held) {
burst();
show.held = null;
return;
}
Object.assign(show.held, { age: 0, burst });
}
function createOpening(calm) {
const show = { held: null };
return {
hold: (id) => { show.held = { id, age: null, burst: null }; },
unlock: (burst) => unlock(show, burst, calm),
step: (seconds, state) => stepShow(show, seconds, state),
shut: () => show.held?.id ?? null,
clicked: () => (show.held?.age ?? 0) >= CLICK,
fresh() {
if (!this.clicked()) return null;
return { id: show.held.id, done: partOf(show.held.age, { from: CLICK, seconds: DONE - CLICK }) };
},
light: () => smooth(partOf(show.held?.age ?? 0, LIGHT)),
draw: (pen) => show.held && drawShow(pen, roomById(show.held.id), show.held.age ?? 0),
};
}
Object.assign($out, { CLICK });
},
'src/view/scene/icons.js': ($out, $need, $part, $here) => {
Object.assign($out, { iconScale, lockPlace, drawIcon });
const { drawFoeIcon } = $need('src/view/cast/foe/index.js');
const { smooth } = $need('src/view/cast/springs.js');
const { wordScale } = $need('src/view/layout.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { traceCrown } = $need('src/view/room/trace.js');
const { circle, clamp, evenly, paint } = $need('src/view/scene/pen.js');
const FADE = { from: 1.3, gone: 2.6 };
const GHOST = { size: 29, halo: 15, haloAlpha: 0.22, bob: 2.5, rate: 3 };
const BLINK = { period: 3.7, seconds: 0.14, open: 0.1 };
const GLANCE = { period: 6.3, seconds: 1.3, ease: 0.25, lean: 0.2, shift: 2.5 };
const PHASE = 1.73;
const LOCK = { size: 12, lift: 1, hang: 0.94, swing: 0.17, rate: 2.6 };
const HELD = { units: 1, up: 0.4 };
const DOT = { radius: 4, alpha: 0.5 };
const CROWN = { half: 10, low: 6, alpha: 0.8 };
const EYES = { open: 1, aside: 0 };
function glanceOf(clock) {
const into = clock % GLANCE.period;
if (into > GLANCE.seconds) return 0;
const way = Math.floor(clock / GLANCE.period) % 2 ? -1 : 1;
return way * smooth(into / GLANCE.ease) * smooth((GLANCE.seconds - into) / GLANCE.ease);
}
function idleOf({ time }, room) {
if (!time) return { top: 0, ...EYES };
const clock = time + room.index * PHASE;
const open = clock % BLINK.period < BLINK.seconds ? BLINK.open : EYES.open;
return { top: Math.sin(clock * GHOST.rate) * GHOST.bob, open, aside: glanceOf(clock) };
}
function drawGhost(pen, { room, pixel, alpha, grow, up, colour }) {
const { ctx } = pen;
const { top, open, aside } = idleOf(pen, room);
const size = GHOST.size * pixel * grow;
ctx.save();
ctx.translate(aside * GLANCE.shift * pixel, top * pixel - up);
ctx.rotate(aside * GLANCE.lean);
circle(ctx, [0, 0], GHOST.halo * pixel * grow);
paint(ctx, colour, alpha * GHOST.haloAlpha);
const look = { sector: room.sector, crown: room.boss, colour, eyes: { open, aside } };
drawFoeIcon(ctx, { at: [0, 0], ...look, size, alpha });
ctx.restore();
}
function drawLock(pen, { room, pixel, grow }) {
const { ctx, time } = pen;
const rest = LOCK.size * pixel * grow;
const { size, lift, alpha } = lockPlace(pen, room, rest);
const swing = LOCK.swing * (rest / size);
const angle = time ? Math.sin(time * LOCK.rate + room.index * PHASE) * swing : 0;
ctx.save();
ctx.globalAlpha = alpha;
ctx.translate(0, -lift - LOCK.hang * size);
ctx.rotate(angle);
pen.view.padlock([0, LOCK.hang * size], { size, colour: sectorColour(room.sector) });
ctx.restore();
}
function drawCrown(ctx, { room, pixel, alpha }) {
traceCrown(ctx, [0, CROWN.low * pixel], CROWN.half * pixel);
paint(ctx, sectorColour(room.sector), alpha * CROWN.alpha);
}
function drawDot({ ctx }, look) {
if (look.room.boss) {
drawCrown(ctx, look);
return;
}
circle(ctx, [0, 0], DOT.radius * look.pixel);
paint(ctx, COLOURS.dim, look.alpha * DOT.alpha);
}
const ICONS = { ghost: drawGhost, padlock: drawLock, dot: drawDot };
function iconScale({ stage, zoom }, room) {
return { pixel: wordScale(stage.size) / (stage.camera.s * room.k), alpha: clamp((FADE.gone - zoom) / (FADE.gone - FADE.from)) };
}
function isVisited({ state }, room) {
const { board, mode, flight } = state;
if (board.here !== room.id) return false;
return mode === 'lock' || flight?.kind === 'lock' || flight?.from?.view === 'spot';
}
function lockPlace(pen, room, rest) {
const { pixel, alpha } = iconScale(pen, room);
const lift = LOCK.lift * pixel;
if (!isVisited(pen, room)) return { size: rest, lift, alpha };
const up = HELD.up * (1 - LOCK.size * pixel);
return { size: Math.max(rest, HELD.units), lift: Math.max(lift, up), alpha: 1 };
}
function drawIcon(pen, room, { kind, grow = 1, shown = 1, up = 0, colour = COLOURS.red }) {
const { pixel, alpha } = iconScale(pen, room);
if ((kind !== 'padlock' && alpha * shown <= 0) || grow <= 0) return;
evenly(pen, [0, 0], () => ICONS[kind](pen, { room, pixel, alpha: alpha * shown, grow, up, colour }));
}
},
'src/view/scene/hud-hearts.js': ($out, $need, $part, $here) => {
Object.assign($out, { heartRow, drawHearts });
const { RULES } = $need('src/core/room.js');
const { createRamp } = $need('src/view/cast/ink.js');
const { hold, mix, smooth } = $need('src/view/cast/springs.js');
const { isWide } = $need('src/view/layout.js');
const { COLOURS } = $need('src/view/palette.js');
const { HUD_SECONDS } = $need('src/view/scene/hud-motion.js');
const { line, paint } = $need('src/view/scene/pen.js');
const HEARTS = { left: 26, gap: 27, size: 9, large: 1.6, emptyAlpha: 0.4, emptyWidth: 2 };
const partOf = ({ size }) => (isWide(size) ? HEARTS.large : 1);
function heartRow(stage) {
const part = partOf(stage);
return { part, left: HEARTS.left * part, gap: HEARTS.gap * part, size: HEARTS.size * part };
}
const HEART = { tip: 0.9, dip: 0.45, wide: 1.7, shoulder: 0.2, lobe: 0.9, crown: 1.3 };
const CRACK = [
{ x: 0, y: -0.45 }, { x: 0.36, y: -0.15 }, { x: -0.28, y: 0.2 }, { x: 0.24, y: 0.55 }, { x: 0, y: 0.95 },
];
const CUT = { top: -2, bottom: 2, side: 3 };
const BLOW = { seconds: 0.11, large: 1.55, small: 1.3, crackWidth: 2 };
const FALL = { apart: 2.5, drift: 15, hop: 60, pull: 340, turn: 0.6, fadeFrom: 0.55, pivot: 0.8, cool: 0.16 };
const FILL = { from: 0.3, past: 0.35 };
const BEAT = { seconds: 1, short: 0.16, second: 0.22, grow: 0.08 };
const cooling = createRamp(COLOURS.ink, COLOURS.red);
const heartsOf = (layer) => layer.spec.hearts || RULES.hearts;
function traceHeart(ctx, [left, top], size) {
const side = (sign) => [
left + sign * size * HEART.wide, top - size * HEART.shoulder,
left + sign * size * HEART.lobe, top - size * HEART.crown,
];
ctx.beginPath();
ctx.moveTo(left, top + size * HEART.tip);
ctx.bezierCurveTo(...side(-1), left, top - size * HEART.dip);
ctx.bezierCurveTo(...side(1).slice(2), ...side(1).slice(0, 2), left, top + size * HEART.tip);
}
function fillHeart(ctx, at, { size, colour }) {
traceHeart(ctx, at, size);
paint(ctx, colour);
}
function emptyHeart(ctx, at) {
traceHeart(ctx, at, HEARTS.size);
line(ctx, { colour: COLOURS.red, width: HEARTS.emptyWidth, alpha: HEARTS.emptyAlpha });
}
function traceCrack(ctx, size) {
CRACK.forEach(({ x, y }, i) => {
if (i) ctx.lineTo(x * size, y * size);
else ctx.moveTo(x * size, y * size);
});
}
function drawBlow(ctx, [left, top], age) {
const size = HEARTS.size * mix(BLOW.large, BLOW.small, smooth(age / BLOW.seconds));
fillHeart(ctx, [left, top], { size, colour: COLOURS.ink });
ctx.save();
ctx.translate(left, top);
ctx.beginPath();
traceCrack(ctx, size);
line(ctx, { colour: COLOURS.bg, width: BLOW.crackWidth });
ctx.restore();
}
function clipHalf(ctx, size, side) {
ctx.beginPath();
ctx.moveTo(0, CUT.top * size);
for (const { x, y } of CRACK) ctx.lineTo(x * size, y * size);
ctx.lineTo(0, CUT.bottom * size);
ctx.lineTo(side * CUT.side * size, CUT.bottom * size);
ctx.lineTo(side * CUT.side * size, CUT.top * size);
ctx.closePath();
ctx.clip();
}
function drawHalf(ctx, [left, top], { side, since }) {
const size = HEARTS.size * BLOW.small;
const done = since / (HUD_SECONDS.fall - BLOW.seconds);
const pivot = side * FALL.pivot * size;
ctx.save();
ctx.translate(left + pivot + side * (FALL.apart + FALL.drift * since), top + since * (FALL.pull * since - FALL.hop));
ctx.rotate(side * FALL.turn * done);
ctx.translate(-pivot, 0);
clipHalf(ctx, size, side);
traceHeart(ctx, [0, 0], size);
paint(ctx, cooling(since / FALL.cool), 1 - smooth((done - FALL.fadeFrom) / (1 - FALL.fadeFrom)));
ctx.restore();
}
function drawFall(ctx, at, age) {
if (age < BLOW.seconds) return drawBlow(ctx, at, age);
for (const side of [-1, 1]) drawHalf(ctx, at, { side, since: age - BLOW.seconds });
return undefined;
}
function beatAt(time) {
const part = time % BEAT.seconds;
const since = part < BEAT.second ? part : part - BEAT.second;
return since < BEAT.short ? Math.sin((since / BEAT.short) * Math.PI) : 0;
}
function fillScale(done) {
return mix(FILL.from, 1, smooth(done)) + FILL.past * Math.sin(hold(done, 0, 1) * Math.PI);
}
function drawFull(ctx, at, { index, motion }) {
const age = motion.fills.get(index);
if (age < 0) return emptyHeart(ctx, at);
if (age !== undefined) emptyHeart(ctx, at);
const beats = motion.hearts === 1 && !motion.calm;
const scale = age === undefined ? 1 + (beats ? BEAT.grow * beatAt(motion.time) : 0) : fillScale(age / HUD_SECONDS.fill);
return fillHeart(ctx, at, { size: HEARTS.size * scale, colour: COLOURS.red });
}
function enlarge(ctx, [left, top], part) {
ctx.translate(left, top);
ctx.scale(part, part);
ctx.translate(-left, -top);
}
function drawHeart(ctx, at, { index, motion }) {
if (index < motion.layer.room.hearts) {
drawFull(ctx, at, { index, motion });
return;
}
emptyHeart(ctx, at);
if (motion.falls.has(index)) drawFall(ctx, at, motion.falls.get(index));
}
function drawHearts({ ctx, edges, stage }, motion, top) {
const { layer } = motion;
if (layer.spec.free) return;
const { part, left, gap } = heartRow(stage);
for (let index = 0; index < heartsOf(layer); index += 1) {
const at = [edges.left + left + index * gap, edges.top + top];
ctx.save();
if (part !== 1) enlarge(ctx, at, part);
drawHeart(ctx, at, { index, motion });
ctx.restore();
}
}
Object.assign($out, { heartsOf });
},
'src/view/scene/hud-foes.js': ($out, $need, $part, $here) => {
Object.assign($out, { foeRow, drawFoes });
const { roomById } = $need('src/core/levels.js');
const { drawFoeIcon } = $need('src/view/cast/foe/index.js');
const { hold, mix, smooth } = $need('src/view/cast/springs.js');
const { COLOURS, foeColour } = $need('src/view/palette.js');
const { heartRow, heartsOf } = $need('src/view/scene/hud-hearts.js');
const { HUD_SECONDS } = $need('src/view/scene/hud-motion.js');
const { line } = $need('src/view/scene/pen.js');
const FOES = { gap: 22, alive: 25, gone: 18, goneAlpha: 0.22, clear: 14, wide: 20.7, air: 1.3 };
const BOSS = { size: 1.25, aside: 3 };
const BOSS_GROUND = BOSS.aside + (FOES.alive * (BOSS.size - 1)) / 2;
const WAIT = { hollow: 0.68, shut: { open: 0, aside: 0 } };
const POP = { grow: 1.35, top: 0.25, white: 0.45, end: 0.7 };
const SPARKS = { count: 7, from: 10, to: 24, long: 6, width: 2, turn: 0.3, start: 0.2 };
function foeRow({ edges, stage }, layer, right) {
const { foes } = layer.spec;
const steps = foes.length - 1;
const row = heartRow(stage);
const hearts = edges.left + row.left + (heartsOf(layer) - 1) * row.gap + row.size;
const left = hearts + FOES.clear + (foes[0]?.boss ? BOSS_GROUND : 0);
const end = right - FOES.clear;
const gap = Math.min(FOES.gap, (end - left - FOES.alive) / Math.max(1, steps));
const half = (steps * gap + FOES.alive) / 2;
const middle = Math.min(Math.max(edges.middle, left + half), end - half);
return { middle, gap, first: middle - (steps * gap) / 2, part: Math.min(1, (gap - FOES.air) / FOES.wide) };
}
function drawGone(ctx, at, { shown, part, kind }) {
drawFoeIcon(ctx, { at, ...kind, size: FOES.gone * part, colour: COLOURS.dim, alpha: shown * FOES.goneAlpha });
}
function drawSparks(ctx, [left, top], { done, colour }) {
const out = smooth((done - SPARKS.start) / (1 - SPARKS.start));
const radius = mix(SPARKS.from, SPARKS.to, out);
ctx.beginPath();
for (let i = 0; i < SPARKS.count; i += 1) {
const angle = SPARKS.turn + (i / SPARKS.count) * Math.PI * 2;
const [across, down] = [Math.cos(angle), Math.sin(angle)];
ctx.moveTo(left + across * radius, top + down * radius);
ctx.lineTo(left + across * (radius + SPARKS.long * (1 - out)), top + down * (radius + SPARKS.long * (1 - out)));
}
line(ctx, { colour, width: SPARKS.width, alpha: 1 - out * out });
}
function drawPopBody(ctx, at, { done, colour, part, kind }) {
const up = smooth(done / POP.top);
const down = smooth((done - POP.white) / (POP.end - POP.white));
const size = FOES.alive * part * mix(mix(1, POP.grow, up), FOES.gone / FOES.alive, down);
const tint = done < POP.white ? COLOURS.ink : colour;
drawFoeIcon(ctx, { at, ...kind, size, colour: tint, alpha: 1 - down });
}
function drawPop(ctx, at, look) {
const left = hold((look.done - POP.top) / (POP.end - POP.top), 0, 1);
if (left) drawGone(ctx, at, { ...look, shown: left });
if (look.done < POP.end) drawPopBody(ctx, at, look);
if (look.done > SPARKS.start) drawSparks(ctx, at, look);
}
function drawWaiting(ctx, at, { colour, part, kind }) {
const size = FOES.alive * part;
drawFoeIcon(ctx, { at, ...kind, size, colour });
drawFoeIcon(ctx, { at, ...kind, size: size * WAIT.hollow, colour: COLOURS.bg, eyes: WAIT.shut });
}
function drawCome(ctx, at, { done, colour, part, kind }) {
const size = FOES.alive * part * mix(1, POP.grow, Math.sin(done * Math.PI));
drawFoeIcon(ctx, { at, ...kind, size, colour: done < POP.top ? COLOURS.ink : colour });
}
function lookOf({ foes, id }, index, rowPart) {
const { key, boss } = foes[index];
const kind = { sector: roomById(id)?.sector, crown: boss };
return { colour: foeColour(key), part: boss ? rowPart * BOSS.size : rowPart, kind };
}
function drawIcon(ctx, at, { index, motion, part: rowPart }) {
const look = lookOf(motion.layer.spec, index, rowPart);
const age = motion.pops.get(index);
if (age !== undefined) return drawPop(ctx, at, { ...look, done: age / HUD_SECONDS.pop });
const come = motion.comes.get(index);
if (come !== undefined) return drawCome(ctx, at, { ...look, done: come / HUD_SECONDS.pop });
if (motion.waiting.has(index)) return drawWaiting(ctx, at, look);
if (motion.alive.has(index)) return drawFoeIcon(ctx, { at, ...look.kind, size: FOES.alive * look.part, colour: look.colour });
return drawGone(ctx, at, { ...look, shown: 1 });
}
function drawFoes({ ctx, edges }, motion, { row, top }) {
motion.layer.spec.foes.forEach(({ boss }, index) => {
const left = row.first + index * row.gap - (boss ? BOSS.aside : 0);
drawIcon(ctx, [left, edges.top + top], { index, motion, part: row.part });
});
}
},
'src/view/scene/hud-count.js': ($out, $need, $part, $here) => {
Object.assign($out, { boardness, countLayout, drawCount });
const { ROOMS } = $need('src/core/levels.js');
const { createRamp } = $need('src/view/cast/ink.js');
const { hold, mix, smooth } = $need('src/view/cast/springs.js');
const { COLOURS, FONT } = $need('src/view/palette.js');
const { HUD_SECONDS, isCounted, isRolling } = $need('src/view/scene/hud-motion.js');
const { write } = $need('src/view/scene/pen.js');
const COUNT = { board: 34, room: 26, quiet: 0.55 };
const LOCK = { size: 0.28, half: 0.86, gap: 6, bump: 0.3 };
const WINDOW = { half: 0.5 };
const colourAt = createRamp(COLOURS.dim, COLOURS.ink);
function boardness({ mode, flight }) {
if (mode === 'board' || mode === 'ending') return 1;
if (mode !== 'flight') return 0;
const done = smooth(flight.elapsed / flight.seconds);
if (flight.to.view === 'board') return done;
return flight.from.view === 'board' ? 1 - done : 0;
}
const textOf = (solved) => `${solved}/${ROOMS.length}`;
const rolled = (age, rank) => smooth((age - rank * HUD_SECONDS.nextDigit) / HUD_SECONDS.roll);
function widthOf(ctx, { text, old }, age) {
return mix(ctx.measureText(old).width, ctx.measureText(text).width, rolled(age, 0));
}
function lookOf(board, count) {
const text = textOf(count.shown);
const old = isRolling(count) ? textOf(count.from) : text;
const colour = colourAt(mix(COUNT.quiet, 1, board));
return { size: mix(COUNT.board, COUNT.room, 1 - board), colour, text, old };
}
function countLayout({ ctx, state, edges }, { count }, { right: margin, top }) {
const [right, middle] = [edges.right - margin, edges.top + top];
const board = boardness(state);
const alpha = state.run?.kernel ? board : 1;
if (!isCounted(count) || !alpha) return { left: right };
const look = lookOf(board, count);
ctx.font = `${look.size}px ${FONT}`;
const lock = look.size * LOCK.size;
const spot = right - widthOf(ctx, look, count.age) - LOCK.gap - lock * LOCK.half;
return { ...look, right, middle, alpha, spot, lock, left: spot - lock * LOCK.half };
}
function drawRollingChar(ctx, { char, was, done }, look) {
const [across, middle] = look.at;
const { width } = ctx.measureText(char);
ctx.save();
ctx.beginPath();
ctx.rect(across - width, middle - look.size * WINDOW.half, width, look.size);
ctx.clip();
if (done < 1) write(ctx, was, { ...look, at: [across, middle - done * look.size] });
if (done > 0) write(ctx, char, { ...look, at: [across, middle + (1 - done) * look.size] });
ctx.restore();
}
function drawRolling(ctx, layout, age) {
const { text, size, colour, middle } = layout;
const old = layout.old.padStart(text.length);
const look = { size, colour, align: 'right' };
let across = layout.right;
let rank = 0;
for (let i = text.length - 1; i >= 0; i -= 1) {
const [char, was] = [text[i], old[i]];
const at = [across, middle];
if (char === was) write(ctx, char, { ...look, at });
else drawRollingChar(ctx, { char, was, done: rolled(age, rank++) }, { ...look, at });
across -= ctx.measureText(char).width;
}
}
function drawCount({ ctx, view }, { count }, layout) {
const { text, size, colour, alpha, right, middle, spot, lock } = layout;
if (!text) return;
ctx.globalAlpha = alpha;
const rolls = isRolling(count);
if (rolls && layout.old !== text) drawRolling(ctx, layout, count.age);
else write(ctx, text, { size, colour, at: [right, middle], align: 'right' });
const bump = rolls ? Math.sin(hold(count.age / HUD_SECONDS.roll, 0, 1) * Math.PI) : 0;
view.padlock([spot, middle], { size: lock * (1 + LOCK.bump * bump), colour });
ctx.globalAlpha = 1;
}
},
'src/view/scene/hear.js': ($out, $need, $part, $here) => {
Object.assign($out, { hearEvent });
const { KERNEL, ROOMS, roomById } = $need('src/core/levels.js');
const { COLOURS, powerColour, sectorColour } = $need('src/view/palette.js');
const { middleOf } = $need('src/view/scene/board-hero.js');
const DIVE = {
noise: { seconds: 0.7, volume: 0.1, highpass: 120, lowpass: 900, to: 5000 },
tone: { from: 110, to: 440, seconds: 0.6, type: 'triangle', volume: 0.12 },
};
const DEEPER = {
noise: { seconds: 0.6, volume: 0.12, highpass: 100, lowpass: 700, to: 6000 },
tone: { from: 90, step: 30, to: 520, rise: 120, seconds: 0.5, type: 'triangle', volume: 0.14 },
};
const OUT = {
noise: { seconds: 1.3, volume: 0.12, highpass: 90, lowpass: 6000, to: 200 },
notes: '13 11 9 6 4 2'.split(' ').map(Number),
base: 196, gap: 0.16, tone: { seconds: 0.3, type: 'triangle', volume: 0.1 },
};
const SOLVED = {
kick: { down: [0, 1], pixels: 6 }, sparks: 40,
burst: { speed: 5, size: 0.12, life: 0.7 },
ring: { radius: 3, seconds: 0.7, width: 0.14 },
hits: [
{ from: 70, to: 34, seconds: 0.4, type: 'sine', volume: 0.28 },
{ from: 520, to: 130, seconds: 0.35, type: 'triangle', volume: 0.18 },
],
noise: { seconds: 0.35, volume: 0.2, highpass: 200, lowpass: 5000, to: 700 },
};
const REVEAL = { notes: 4, base: 392, wait: 0.45, room: 0.35, gap: 0.06, tone: { seconds: 0.26, type: 'triangle', volume: 0.12 } };
const STAR = { base: 392, from: 2, step: 2, tone: { seconds: 0.18, type: 'triangle', volume: 0.12 } };
const WON = {
kick: { up: [0, -1], pixels: 5 }, sparks: 22,
burst: { speed: 6, size: 0.09, life: 0.8 },
ring: { inner: 0.95, radius: 1.7, seconds: 0.45, width: 0.1 },
notes: '0 4 7 12'.split(' ').map(Number), base: 392, gap: 0.09, tone: { seconds: 0.3, type: 'triangle', volume: 0.14 },
};
const WORN = { ring: { radius: 1.3, seconds: 0.35, width: 0.12 }, base: 392, tone: { seconds: 0.14, type: 'triangle', volume: 0.1 } };
const CHORD = { root: 0, third: 2, fifth: 3, octave: 5 };
const ENDING_SHOW = {
key: { notes: [0, 2], base: 392, gap: 0.12, tone: { seconds: 0.3, type: 'triangle', volume: 0.12 } },
plunge: {
kick: { down: [0, 1], pixels: 5 },
hit: { from: 180, to: 60, seconds: 0.18, type: 'triangle', volume: 0.22 },
noise: { seconds: 0.1, volume: 0.16, highpass: 900, lowpass: 7000 },
},
turn: { from: 300, to: 620, seconds: 0.32, type: 'triangle', volume: 0.14 },
wake: {
sparks: 36, burst: { speed: 7, size: 0.1, life: 0.9 }, ring: { inner: 0.6, radius: 7.5, seconds: 1.9, width: 0.16 },
notes: 9, base: 196, gap: 0.21, tone: { seconds: 0.42, type: 'triangle', volume: 0.12 },
},
shine: { notes: Object.values(CHORD), base: 392, gap: 0.05, tone: { seconds: 1.1, type: 'triangle', volume: 0.11 } },
};
const REFUSED = { from: 150, to: 90, seconds: 0.16, type: 'square', volume: 0.12, lowpass: 900 };
function playTone(sound, { from, ...look }) {
sound.tone(from, look);
}
function hearDive({ sound }) {
sound.noise(DIVE.noise);
playTone(sound, DIVE.tone);
}
function hearDeeper({ sound }, state) {
const { index } = state.run.layers.at(-1);
const { from, step, to, rise, ...look } = DEEPER.tone;
sound.noise(DEEPER.noise);
sound.tone(from + index * step, { ...look, to: to + index * rise });
}
function hearOut({ sound }) {
sound.noise(OUT.noise);
OUT.notes.forEach((note, i) => sound.tone(sound.note(note, OUT.base), { ...OUT.tone, delay: i * OUT.gap }));
}
const FLIGHTS = { dive: hearDive, deeper: hearDeeper, out: hearOut };
function onFlight(scene, event, state) {
scene.kit.effects.rebase(event.to);
FLIGHTS[event.kind]?.(scene.kit, state);
}
function onRoomEnter(scene, event, state) {
if (event.cold) scene.kit.effects.rebase(state.run.layers[0].frame);
}
function listenForStars({ board, kit: { sound } }) {
board.chime((place) => sound.tone(sound.note(STAR.from + place * STAR.step, STAR.base), STAR.tone));
}
function onLockCleared(scene, { kind, id }, state) {
if (kind === 'echo' || kind === 'final') return;
listenForStars(scene);
if (kind !== 'lock') return;
scene.cleared = id;
scene.board.hold(id);
if (state.board.solved.length === ROOMS.length) scene.kernel.hidden = true;
}
function celebrate({ effects, sound }, room) {
const at = [room.x, room.y];
const colour = sectorColour(room.sector);
effects.kick(SOLVED.kick.down, SOLVED.kick.pixels);
effects.burst(at, SOLVED.sparks, { ...SOLVED.burst, colour });
effects.ring(at, { ...SOLVED.ring, colour });
for (const hit of SOLVED.hits) playTone(sound, hit);
sound.noise(SOLVED.noise);
}
function onArrive(scene, event) {
if (event.kind !== 'out') return;
const { cleared, kit } = scene;
if (cleared) scene.board.unlock(() => celebrate(kit, roomById(cleared)));
scene.cleared = null;
}
function onRoomsOpened({ kit }, event) {
const { sound } = kit;
event.rooms.forEach((_, room) => {
for (let i = 0; i < REVEAL.notes; i += 1) {
const delay = REVEAL.wait + room * REVEAL.room + i * REVEAL.gap;
sound.tone(sound.note(i * 2 + room, REVEAL.base), { ...REVEAL.tone, delay });
}
});
}
function onKernelOpen(scene) {
scene.kernel = { hidden: false, age: 0 };
}
const heroPlace = ({ board }) => middleOf(roomById(board.here));
function onPowerWon({ kit: { effects, sound }, board }, { name }, state) {
const at = heroPlace(state);
const colour = powerColour(name);
effects.kick(WON.kick.up, WON.kick.pixels);
effects.burst(at, WON.sparks, { ...WON.burst, colour });
effects.ring(at, { ...WON.ring, colour });
WON.notes.forEach((note, i) => sound.tone(sound.note(note, WON.base), { ...WON.tone, delay: i * WON.gap }));
board.cheer();
}
function onWorn({ kit: { effects, sound } }, { name }, state) {
effects.ring(heroPlace(state), { ...WORN.ring, colour: powerColour(name) });
sound.tone(WORN.base, WORN.tone);
}
function playNotes(sound, { notes, base, gap, tone }) {
notes.forEach((note, i) => sound.tone(sound.note(note, base), { ...tone, delay: i * gap }));
}
function onEnding({ board, kit: { sound } }) {
board.cheer();
playNotes(sound, ENDING_SHOW.key);
}
const CHIP = [KERNEL.x, KERNEL.y];
const BEAT_SHOWS = {
plunge({ kit: { effects, sound } }) {
const { kick, hit, noise } = ENDING_SHOW.plunge;
effects.kick(kick.down, kick.pixels);
playTone(sound, hit);
sound.noise(noise);
},
turn: ({ kit: { sound } }) => playTone(sound, ENDING_SHOW.turn),
wake({ kit, board }) {
const { sparks, burst, ring, notes, ...look } = ENDING_SHOW.wake;
celebrate(kit, KERNEL);
kit.effects.burst(CHIP, sparks, { ...burst, colour: COLOURS.ink });
kit.effects.ring(CHIP, { ...ring, colour: COLOURS.ink });
playNotes(kit.sound, { ...look, notes: Array.from({ length: notes }, (_, i) => i) });
board.cheer();
},
shine({ kit: { sound }, board }) {
playNotes(sound, ENDING_SHOW.shine);
board.cheer();
},
};
const onEndingBeat = (scene, { beat }) => BEAT_SHOWS[beat](scene);
function onRefused(scene, event) {
scene.refused = { room: event.room, age: 0 };
playTone(scene.kit.sound, REFUSED);
}
const HANDLERS = {
flight: onFlight, 'room-enter': onRoomEnter, 'lock-cleared': onLockCleared, arrive: onArrive,
'rooms-opened': onRoomsOpened, 'kernel-open': onKernelOpen, 'power-won': onPowerWon, worn: onWorn, refused: onRefused,
ending: onEnding, 'ending-beat': onEndingBeat,
};
function hearEvent(scene, event, state) {
HANDLERS[event.type]?.(scene, event, state);
scene.view.hear(event, state);
}
},
'src/view/scene/board-hero.js': ($out, $need, $part, $here) => {
Object.assign($out, { mapStandOf, middleOf, createBoardHero });
const { BOARD_FRAME } = $need('src/core/board.js');
const { ENDING } = $need('src/core/ending.js');
const { distance, holds, reach, rimOf } = $need('src/core/geometry.js');
const { roomById } = $need('src/core/levels.js');
const { BODY } = $need('src/view/cast/hero/poses.js');
const { STANCE, createMapHero } = $need('src/view/cast/hero/map.js');
const { hold, mix, mixPoint, nearestTurn, smooth } = $need('src/view/cast/springs.js');
const { createWall, placeOn } = $need('src/view/cast/wall.js');
const { COLOURS } = $need('src/view/palette.js');
const { TURN } = $need('src/view/room/trace.js');
const { BLEND, layerShare } = $need('src/view/scene/board-blend.js');
const { wideOf } = $need('src/view/stage.js');
const { drawEndingKey, footInEnding } = $need('src/view/scene/map-ending.js');
const { circle, clamp, evenly, line, paint, segment } = $need('src/view/scene/pen.js');
const HERO = { size: 0.62, kernel: 0.46, body: 0.65 };
const BOX = { half: 0.34, tall: 1.36, across: 4, up: 6 };
const CLEAR = { icon: 0.45, kernel: 1.64 };
const SEARCH = { step: 0.02, lean: 0.43, beside: 0.3, flat: 0.8, probe: 0.01, perLean: 0.7, perBend: 0.9 };
const SHADE = { wide: 0.56, tall: 0.78, alpha: 0.72 };
const LEAP = { seconds: 0.2, head: 0.65, tail: 0.35, width: 0.2, core: 0.07, spot: 0.15, glow: 0.45 };
const FLASH = { from: 0.13, until: 0.38, gap: 0.08, rays: 5, fan: 0.55, near: 0.06, long: 0.42, width: 0.06, spot: 0.12 };
const ARC = { seconds: 0.42, high: 0.25 };
const LAND = { seconds: 0.2, squash: 0.24, spread: 0.55, mark: 0.05 };
const CALM = { settle: 2 };
const NEAR = { from: 2, gone: 3 };
const leanOf = (up) => Math.atan2(up[0], -up[1]);
const BOX_POINTS = Array.from({ length: (BOX.across + 1) * BOX.up }, (_, i) => {
const [column, row] = [i % (BOX.across + 1), Math.floor(i / (BOX.across + 1)) + 1];
return [(2 * column / BOX.across - 1) * BOX.half, (row / BOX.up) * BOX.tall];
});
function boxFits(shape, stand, keep) {
return BOX_POINTS.every(([along, high]) => {
const point = placeOn(stand, [along * stand.size, high * stand.size]);
return holds(shape, point) && distance(point, keep.at) >= keep.radius;
});
}
function standOn(wall, along, size) {
const foot = wall.pointAt(along);
const feet = [-1, 1].map((side) => wall.pointAt(along + side * BODY.foot * size));
const stand = wall.standAt(along, STANCE * size);
return { ...stand, foot, feet, lean: leanOf(stand.up), bend: bendAt(wall, along, size), size };
}
function bendAt(wall, along, size) {
const [back, front] = [-1, 1].map((side) => leanOf(wall.standAt(along + side * SEARCH.flat * size, SEARCH.probe).up));
return Math.abs(nearestTurn(back, front) - back);
}
function costOf({ at, lean, bend }, room) {
const tipped = Math.abs(lean) * SEARCH.perLean + bend * SEARCH.perBend;
return Math.abs(at[0] - (room.x - SEARCH.beside)) + tipped - (at[1] - room.y);
}
const onBoard = ({ x, y, k }, point) => [x + point[0] * k, y + point[1] * k];
const widened = ([left, top], wide) => [left * wide, top];
const seenShape = (room, wide) => room.shape.map((corner) => widened(onBoard(room, corner), wide));
const seenRoom = (room, wide) => ({ ...room, x: room.x * wide });
const standOnBoard = (stand, wide) => ({
...stand, at: widened(stand.at, 1 / wide), foot: widened(stand.foot, 1 / wide), feet: stand.feet.map((foot) => widened(foot, 1 / wide)),
});
function findStand(given, wide) {
const room = seenRoom(given, wide);
const shape = seenShape(given, wide);
const wall = createWall(rimOf(shape));
const keep = { at: [room.x, room.y], radius: room.kernel ? CLEAR.kernel : CLEAR.icon };
const size = room.kernel ? HERO.kernel : HERO.size;
let best = null;
for (let along = 0; along < wall.length; along += SEARCH.step) {
const stand = standOn(wall, along, size);
const cost = costOf(stand, room);
const isBetter = Math.abs(stand.lean) <= SEARCH.lean && (!best || cost < best.cost);
if (isBetter && boxFits(shape, stand, keep)) best = { ...stand, cost };
}
return standOnBoard(best, wide);
}
const STANDS = new Map();
function mapStandOf(room, wide = 1) {
const key = `${room.id} ${wide}`;
if (!STANDS.has(key)) STANDS.set(key, findStand(room, wide));
return STANDS.get(key);
}
function middleOf(room, wide = 1) {
const { at, up, size } = mapStandOf(room, wide);
return [at[0] + (up[0] * HERO.body * size) / wide, at[1] + up[1] * HERO.body * size];
}
function bodyIn(memory, room) {
const { wide } = memory;
if (memory.body?.id !== room.id || memory.body.wide !== wide) {
const { foot, size } = mapStandOf(room, wide);
const [left, top] = widened(foot, wide);
const scaled = (corner) => [(corner[0] - left) / size, (corner[1] - top) / size];
const ground = { shape: seenShape(room, wide).map(scaled), feet: [0, 0] };
memory.body = { id: room.id, wide, hero: createMapHero(memory.calm, ground) };
}
return memory.body.hero;
}
function departureOf({ run, flight }) {
const { frame, room } = run.layers.at(-1);
const wall = createWall(room.rim);
const along = wall.placeOf([room.hero.x, room.hero.y]);
return {
foot: onBoard(frame, wall.pointAt(along)), size: frame.k,
lean: leanOf(wall.standAt(along, STANCE).up), seconds: flight.seconds, blend: Math.min(BLEND, flight.seconds),
};
}
function remember(memory, { state, calm }) {
if (state.run) {
memory.from = state.flight?.kind === 'out' && !calm ? departureOf(state) : null;
return;
}
if (state.flight) memory.from = null;
if (state.mode === 'board') memory.room = state.board.here;
}
const goesToRoom = ({ flight, run }) => flight?.kind === 'dive' || (flight?.kind === 'lock' && !run);
const staysHere = (memory, { board }) => memory.room === board.here;
function leapOf(memory, { state, calm }) {
const { flight } = state;
if (calm || !memory.room || !goesToRoom(state) || staysHere(memory, state)) return null;
return flight.elapsed < (state.run ? FLASH.until : LEAP.seconds) ? flight.elapsed : null;
}
function drawStreak(pen, [from, to], done) {
const { ctx } = pen;
const head = mixPoint(from, to, smooth(done / LEAP.head));
const tail = mixPoint(from, to, smooth((done - LEAP.tail) / (1 - LEAP.tail)));
ctx.lineCap = 'round';
segment(ctx, tail, head);
evenly(pen, head, () => {
line(ctx, { colour: COLOURS.teal, width: LEAP.width * (1 - done * done), alpha: LEAP.glow });
line(ctx, { colour: COLOURS.ink, width: LEAP.core });
circle(ctx, head, LEAP.spot * (1 - done * done));
paint(ctx, COLOURS.ink);
});
ctx.lineCap = 'butt';
}
function outsideWall(from, { frame, room }) {
const hero = [room.hero.x, room.hero.y];
const [across, down] = [(from[0] - frame.x) / frame.k - hero[0], (from[1] - frame.y) / frame.k - hero[1]];
const length = Math.hypot(across, down);
const way = [across / length, down / length];
const span = reach(room.shape, hero, way) + FLASH.gap / frame.k;
if (span >= length) return null;
return { at: onBoard(frame, [hero[0] + way[0] * span, hero[1] + way[1] * span]), way };
}
function drawFlash({ ctx }, { at, way }, done) {
if (done <= 0 || done >= 1) return;
const out = smooth(done);
const back = Math.atan2(way[1], way[0]);
const [start, end] = [FLASH.near + FLASH.long * out / 2, FLASH.near + FLASH.long * out];
for (let i = 0; i < FLASH.rays; i += 1) {
const angle = back + (i - (FLASH.rays - 1) / 2) * FLASH.fan;
const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
segment(ctx, [at[0] + dx * start, at[1] + dy * start], [at[0] + dx * end, at[1] + dy * end]);
line(ctx, { colour: COLOURS.ink, width: FLASH.width, alpha: 1 - done * done });
}
circle(ctx, at, FLASH.spot * (1 - out));
paint(ctx, COLOURS.teal);
}
function leap(memory, pen, elapsed) {
const { run, board } = pen.state;
const from = middleOf(roomById(memory.room), memory.wide);
const wall = run ? outsideWall(from, run.layers[0]) : null;
if (run && !wall) return;
const to = wall ? wall.at : middleOf(roomById(board.here), memory.wide);
if (elapsed < LEAP.seconds) drawStreak(pen, [from, to], elapsed / LEAP.seconds);
if (wall) evenly(pen, wall.at, () => drawFlash(pen, wall, (elapsed - FLASH.from) / (FLASH.until - FLASH.from)));
}
const restPose = ({ foot, size, lean }) => ({ at: foot, size, lean, turn: 0, landed: 1 });
function arcPose(stand, from, age) {
const done = smooth(smooth(age / ARC.seconds));
const [left, top] = mixPoint(from.foot, stand.foot, done);
return {
at: [left, top - Math.sin(Math.PI * done) * ARC.high], size: mix(from.size, stand.size, done), lean: stand.lean,
turn: (nearestTurn(stand.lean, from.lean) - stand.lean) * (1 - done),
landed: hold((age - ARC.seconds) / LAND.seconds, 0, 1),
};
}
function ageOf({ seconds, blend }, { flight, board }) {
return flight ? flight.elapsed - (seconds - blend) : blend + board.arrived;
}
function endingPose(stand, ending, wide) {
const { at, hop } = footInEnding(ending, stand.foot, wide);
return { at, size: stand.size, lean: stand.lean * (1 - hop), turn: 0, landed: hold((ending.elapsed - ENDING.land) / LAND.seconds, 0, 1) };
}
function poseOf(memory, { state }) {
const stand = mapStandOf(roomById(state.board.here), memory.wide);
const age = memory.from ? ageOf(memory.from, state) : Infinity;
if (age < ARC.seconds + LAND.seconds) return arcPose(stand, memory.from, Math.max(0, age));
return state.ending ? endingPose(stand, state.ending, memory.wide) : restPose(stand);
}
function drawMark({ ctx }, landed) {
if (landed <= 0 || landed >= 1) return;
segment(ctx, [-LAND.spread * landed, 0], [LAND.spread * landed, 0]);
line(ctx, { colour: COLOURS.teal, width: LAND.mark, alpha: 1 - landed });
}
function drawShade({ ctx }, size) {
ctx.beginPath();
ctx.ellipse(0, -HERO.body * size, SHADE.wide * size, SHADE.tall * size, 0, 0, TURN);
paint(ctx, COLOURS.bg, SHADE.alpha);
}
function paintBody(pen, body, { at, size, lean, turn, landed }) {
const { ctx } = pen;
const squash = LAND.squash * Math.sin(Math.PI * landed) * (1 - landed);
ctx.save();
ctx.translate(...at);
ctx.rotate(turn + lean);
drawMark(pen, landed);
ctx.scale(1 + squash, 1 - squash);
drawShade(pen, size);
ctx.rotate(-lean);
body.draw(ctx, { at: [0, 0], size });
ctx.restore();
}
function standsOnBoard(memory, { state, calm }) {
const { run, flight } = state;
if (!run) return true;
if (flight?.kind === 'dive') return staysHere(memory, state) && flight.elapsed < BLEND;
if (flight?.kind !== 'out') return false;
return calm || layerShare(flight) < 1;
}
function shownOf(memory, { state, calm, zoom = 1 }) {
const { flight, run } = state;
if (run && flight?.kind === 'out' && !calm) return 1;
const near = clamp((NEAR.gone - zoom) / (NEAR.gone - NEAR.from));
if (run) return near * (1 - layerShare(flight));
const isComing = flight?.kind === 'lock' && !staysHere(memory, state);
return isComing ? near * clamp((flight.elapsed - LEAP.seconds) / BLEND) : near;
}
function fadeBody(pen, shown, paintIt) {
if (shown >= 1) paintIt(pen);
else pen.group?.(shown, (ctx) => {
pen.stage.useFrame(BOARD_FRAME);
paintIt({ ...pen, ctx });
});
}
function drawBody(memory, pen) {
const body = bodyIn(memory, roomById(pen.state.board.here));
const pose = poseOf(memory, pen);
const shown = pen.state.ending ? 1 : shownOf(memory, pen);
fadeBody(pen, shown, (into) => evenly(into, pose.at, () => paintBody(into, body, pose)));
if (pen.state.ending) drawEndingKey(pen, pose.at);
}
function createBoardHero(calm) {
const memory = { calm, wide: 1, room: null, from: null, body: null, lived: 0 };
return {
step(seconds, pen) {
remember(memory, pen);
if (pen.state.run) return;
bodyIn(memory, roomById(pen.state.board.here)).wear({ ...pen.state.growth, ready: true });
if (calm && memory.lived > CALM.settle) return;
memory.lived += seconds;
bodyIn(memory, roomById(pen.state.board.here)).step(seconds);
},
cheer: () => memory.body?.hero.cheer(),
draw(pen) {
memory.wide = pen.boardWide ?? 1;
if (pen.state.run) remember(memory, pen);
const elapsed = leapOf(memory, pen);
if (elapsed !== null) leap(memory, pen, elapsed);
else if (standsOnBoard(memory, pen)) drawBody(memory, pen);
},
};
}
},
'src/view/scene/map-ending.js': ($out, $need, $part, $here) => {
Object.assign($out, { chipInEnding, footInEnding, drawEndingKey, drawEndingLight });
const { ENDING, nightAt, roomLight, sinceWake } = $need('src/core/ending.js');
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { mix, smooth } = $need('src/view/cast/springs.js');
const { drawKey } = $need('src/view/key.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { drawIcon } = $need('src/view/scene/icons.js');
const { circle, clamp, evenly, outline, paint } = $need('src/view/scene/pen.js');
const LIGHT = { seconds: 0.95, alpha: 0.3, rest: 0.12 };
const GHOST = { from: 0.5, seconds: 0.4, goes: 1.5, high: 1.5, grow: 0.25 };
const STAND = { aside: -0.36, top: -0.61 };
const KEY = { size: 1.02, ahead: 0.36, off: 0.06, deep: 0.05, from: 0.25, seconds: 0.4, draws: 0.14 };
const HOP = 0.55;
const GLOW = { radius: 0.72, alpha: 0.2, core: 0.36 };
const between = (elapsed, from, to) => clamp((elapsed - from) / (to - from));
const lightInEnding = ({ ending }, room) => (ending ? roomLight(room, ending.elapsed) : 1);
function chipInEnding({ ending }) {
if (!ending) return 1;
return Math.max(1 - nightAt(ending.elapsed), smooth(between(ending.elapsed, ENDING.turn, ENDING.wake)));
}
function footInEnding({ elapsed }, foot, wide) {
const hop = smooth(between(elapsed, ENDING.hop, ENDING.land));
const [left, top] = [KERNEL.x + STAND.aside / wide, KERNEL.y + STAND.top];
return { at: [mix(foot[0], left, hop), mix(foot[1], top, hop) - Math.sin(Math.PI * hop) * HOP], hop };
}
function lightRooms({ ctx, stage }, elapsed) {
ctx.globalCompositeOperation = 'lighter';
for (const room of ROOMS) {
const passed = clamp(sinceWake(room, elapsed) / LIGHT.seconds);
if (!passed) continue;
stage.useFrame({ x: room.x, y: room.y, k: room.k });
outline(ctx, room.shape);
paint(ctx, sectorColour(room.sector), LIGHT.rest * smooth(passed) + (LIGHT.alpha - LIGHT.rest) * Math.sin(passed * Math.PI));
}
ctx.globalCompositeOperation = 'source-over';
}
function drawGhosts(pen, elapsed) {
const shown = smooth(between(elapsed, GHOST.from, GHOST.from + GHOST.seconds));
for (const room of ROOMS) {
const gone = clamp(sinceWake(room, elapsed) / GHOST.goes);
pen.stage.useFrame({ x: room.x, y: room.y, k: room.k });
drawIcon(pen, room, {
kind: 'ghost', shown: shown * (1 - gone ** 2), grow: 1 + GHOST.grow * gone, up: GHOST.high * gone ** 2,
colour: gone > 0 ? COLOURS.ink : COLOURS.red,
});
}
}
function tipOf({ elapsed }, [left, top], wide) {
const down = between(elapsed, ENDING.land, ENDING.plunge);
const rest = [left + KEY.ahead / wide, top - KEY.off];
const drawn = rest[1] - KEY.draws * Math.sin(Math.PI * down);
return [rest[0], mix(drawn, KERNEL.y + KEY.deep, down ** 2)];
}
function drawEndingKey(pen, foot) {
const { ctx, state: { ending } } = pen;
const { elapsed } = ending;
const size = KEY.size * smooth(between(elapsed, KEY.from, KEY.from + KEY.seconds));
if (size <= 0) return;
const at = tipOf(ending, foot, pen.boardWide ?? 1);
const turned = Math.cos(Math.PI * smooth(between(elapsed, ENDING.turn, ENDING.wake)));
evenly(pen, at, () => {
const middle = [at[0], at[1] - size / 2];
circle(ctx, middle, GLOW.radius * size);
paint(ctx, COLOURS.teal, GLOW.alpha * GLOW.core);
circle(ctx, middle, GLOW.radius * GLOW.core * 2 * size);
paint(ctx, COLOURS.teal, GLOW.alpha);
drawKey(ctx, at, { size, colour: COLOURS.ink, casing: COLOURS.bg, turned });
});
}
function drawEndingLight(pen) {
const { ending } = pen.state;
if (!ending) return;
lightRooms(pen, ending.elapsed);
drawGhosts(pen, ending.elapsed);
}
Object.assign($out, { lightInEnding });
},
'src/view/key.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawKey });
const RING = { up: 0.79, half: 0.21, cut: 0.1, hole: 0.1, holeCut: 0.045 };
const COLLAR = { half: 0.115, top: 0.58, low: 0.52 };
const BLADE = 0.06;
const DRAWN = { casing: 0.1, thin: 0.16 };
const TEETH = [{ low: 0, top: 0.08, out: 0.21 }, { low: 0.13, top: 0.2, out: 0.15 }, { low: 0.25, top: 0.33, out: 0.21 }];
const KEY_WIDE = 2 * RING.half;
function octagon(half, cut) {
const inner = half - cut;
return [[-inner, -half], [inner, -half], [half, -inner], [half, inner], [inner, half], [-inner, half], [-half, inner], [-half, -inner]]
.map(([across, down]) => [across, down - RING.up]);
}
function outerLine() {
const teeth = TEETH.flatMap(({ low, top, out }) => [[BLADE, -low], [out, -low], [out, -top], [BLADE, -top]]);
const collar = (side) => [[side * BLADE, -COLLAR.low], [side * COLLAR.half, -COLLAR.low], [side * COLLAR.half, -COLLAR.top]];
const [topLeft, topRight, rightHigh, rightLow, lowRight, lowLeft, leftLow, leftHigh] = octagon(RING.half, RING.cut);
return [
...teeth, ...collar(1), lowRight, rightLow, rightHigh, topRight, topLeft, leftHigh, leftLow, lowLeft,
...collar(-1).reverse(), [-BLADE, 0],
];
}
const OUTER = outerLine();
const HOLE = octagon(RING.hole, RING.holeCut);
const PERCENT = 100;
const roundTo = (value) => `${(value * PERCENT).toFixed(1)}%`;
function clipOf(outer, high) {
const line = [...outer, outer[0], ...HOLE, HOLE[0]];
return `polygon(evenodd,${line.map(([across, down]) => `${roundTo(across / KEY_WIDE + 1 / 2)} ${roundTo((down + 1) / high)}`).join(',')})`;
}
const BOW = OUTER.filter(([, down]) => down <= -COLLAR.low);
const KEY_CLIPS = { key: clipOf(OUTER, 1), bow: clipOf(BOW, 1 - COLLAR.low) };
function trace(ctx, line) {
line.forEach(([left, top], i) => (i ? ctx.lineTo(left, top) : ctx.moveTo(left, top)));
ctx.closePath();
}
function drawKey(ctx, at, { size, colour, casing, turned = 1 }) {
const flat = Math.sign(turned || 1) * Math.max(DRAWN.thin, Math.abs(turned));
ctx.save();
ctx.translate(at[0], at[1]);
ctx.scale(size * flat, size);
ctx.lineJoin = 'round';
ctx.beginPath();
trace(ctx, OUTER);
ctx.strokeStyle = casing;
ctx.lineWidth = DRAWN.casing;
ctx.stroke();
trace(ctx, HOLE);
ctx.fillStyle = colour;
ctx.fill('evenodd');
ctx.restore();
}
Object.assign($out, { KEY_WIDE, KEY_CLIPS });
},
'src/view/cast/wall.js': ($out, $need, $part, $here) => {
Object.assign($out, { createWall, seenFrom });
const { edgesOf, rimPoint, rimPosition } = $need('src/core/geometry.js');
const { unitOf } = $need('src/view/cast/ways.js');
const LAPS = [-1, 0, 1];
function sideOf(shape) {
let twice = 0;
for (const [from, to] of edgesOf(shape)) twice += from[0] * to[1] - to[0] * from[1];
return twice > 0 ? 1 : -1;
}
const inFirstLap = (along, length) => ((along % length) + length) % length;
function cornersBetween({ marks, length }, from, to) {
const all = LAPS.flatMap((lap) => marks.slice(1).map((mark) => mark + lap * length));
return all.filter((mark) => mark > from && mark < to);
}
function placesRound(rim, along, reach) {
const place = inFirstLap(along, rim.length);
const [from, to] = [place - reach, place + reach];
return [from, ...cornersBetween(rim, from, to), to];
}
function createWall(rim) {
const side = sideOf(rim.shape);
const pointAt = (along) => rimPoint(rim, along).slice(0, 2);
return {
length: rim.length,
pointAt,
placeOf: (point) => rimPosition(rim, point),
stretch: (along, reach) => placesRound(rim, along, reach).map(pointAt),
between(from, to) {
const gap = inFirstLap(to - from, rim.length);
return gap > rim.length / 2 ? gap - rim.length : gap;
},
standAt(along, half) {
const [back, front] = [pointAt(along - half), pointAt(along + half)];
const way = unitOf([front[0] - back[0], front[1] - back[1]]);
const at = [(back[0] + front[0]) / 2, (back[1] + front[1]) / 2];
return { at, way, up: [-way[1] * side, way[0] * side] };
},
};
}
const placeOn = ({ at, way, up }, [along, high]) => [
at[0] + way[0] * along + up[0] * high, at[1] + way[1] * along + up[1] * high,
];
function seenFrom({ at, way, up }, point) {
const [dx, dy] = [point[0] - at[0], point[1] - at[1]];
return [dx * way[0] + dy * way[1], dx * up[0] + dy * up[1]];
}
Object.assign($out, { placeOn });
},
'src/view/cast/hero/map.js': ($out, $need, $part, $here) => {
Object.assign($out, { createMapHero });
const { box, rimOf, rimPosition } = $need('src/core/geometry.js');
const { createRoom } = $need('src/core/room.js');
const { createWall, placeOn } = $need('src/view/cast/wall.js');
const { createHero } = $need('src/view/cast/hero/index.js');
const STANCE = 0.35;
const FLOOR = { width: 6, height: 4 };
const FLAT = { shape: box(FLOOR.width, FLOOR.height), feet: [0, FLOOR.height / 2] };
const LOOK = { aside: 4, high: 4.6, rate: 0.6 };
const CHEER_SECONDS = 1.6;
const NO_AIM = { preview: null, cancel: false };
const BUILT = { steps: 30, rate: 60 };
function createLedge({ shape, feet }) {
const wall = createWall(rimOf(shape));
const stand = wall.standAt(rimPosition(rimOf(shape), feet), STANCE);
const lookAt = (aside) => placeOn(stand, [aside, LOOK.high]);
const [left, top] = lookAt(LOOK.aside);
const foe = { x: left, y: top, vx: 1, vy: 0 };
return { room: createRoom({ shape, start: feet, foes: [foe] }), lookAt };
}
function drawAt(body, feet, { ctx, at, size }) {
ctx.save();
ctx.translate(...at);
ctx.scale(size, size);
ctx.translate(-feet[0], -feet[1]);
body.draw({ ctx });
ctx.restore();
}
function createMood(calm, { room: { foes: [seen] }, lookAt }) {
const clock = { time: 0, cheer: 0 };
const sight = { calm, waits: false, aim: NO_AIM, hole: null, scarf: null, cheers: false };
return {
sight,
pass(seconds) {
if (!calm) clock.time += seconds;
clock.cheer -= seconds;
sight.cheers = clock.cheer > 0;
[seen.x, seen.y] = lookAt(LOOK.aside * Math.cos(clock.time * LOOK.rate));
},
cheer() {
clock.cheer = CHEER_SECONDS;
},
};
}
function createMapHero(calm, ground = FLAT) {
const ledge = createLedge(ground);
const body = createHero(ledge.room, 'hero');
const { sight, pass, cheer } = createMood(calm, ledge);
const step = (seconds) => {
pass(seconds);
body.step(seconds, sight);
};
for (let i = 0; i < BUILT.steps; i += 1) step(1 / BUILT.rate);
return {
step,
wear(scarf) {
sight.scarf = scarf;
body.step(0, sight);
},
cheer,
pose: body.pose,
draw: (ctx, { at, size }) => drawAt(body, ground.feet, { ctx, at, size }),
};
}
Object.assign($out, { STANCE });
},
'src/view/cast/hero/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { createHero });
const { RULES } = $need('src/core/room.js');
const { createSpring, follow, mixPoint } = $need('src/view/cast/springs.js');
const { createWall } = $need('src/view/cast/wall.js');
const { moved } = $need('src/view/cast/ways.js');
const { createHeroCloth, grownBy } = $need('src/view/cast/hero/cloth.js');
const { drawHero } = $need('src/view/cast/hero/draw.js');
const { createIdle, droopOf, stepIdle } = $need('src/view/cast/hero/idle.js');
const { begin, hear, heldAt, moveTo, pointsNow, sizeOf, standing, stepMode, wholeOf } = $need('src/view/cast/hero/modes.js');
const { GROWN, heldBack } = $need('src/view/cast/hero/poses.js');
const { skeletonOf, trunkOf } = $need('src/view/cast/hero/skeleton.js');
const { FACE, restWish, wishOf } = $need('src/view/cast/hero/wishes.js');
const SLACK = 1.03;
const FASTEST = RULES.dash * SLACK;
const PHASES = { hero: 0, twin: 1.9 };
const RATES = {
crouch: { rate: 17, damping: 0.5 }, lean: { rate: 16, damping: 0.62 }, tilt: { rate: 18, damping: 0.8 }, yaw: { rate: 15 },
lit: { rate: 30 }, grip: { rate: 26, damping: 0.75 }, palm: { rate: 18, damping: 0.6 }, blade: { rate: 30, damping: 0.8 },
};
const GLANCE = 0.24;
const SAFE = { most: 0.9, rate: 9.4, calm: 0.6 };
const ON_WALL = new Set(['build', 'stand', 'land']);
const PLAIN = { steps: 0, worn: null, ready: false };
const pair = () => [createSpring(), createSpring()];
function createSprings() {
return {
crouch: createSpring(), lean: createSpring(), tilt: createSpring(), lit: createSpring(1), yaw: createSpring(FACE.rest),
grip: pair(), palm: pair(), blade: pair(),
};
}
const handOf = ({ way, up }) => Math.sign(way[0] * up[1] - way[1] * up[0]);
function createBody(room, who) {
const body = {
room, who, wall: createWall(room.rim), springs: createSprings(), cloth: createHeroCloth(), scarf: PLAIN, idle: createIdle(who),
time: PHASES[who], calm: false, facing: 1, path: null, goal: null, turn: 0, wonFor: null,
};
moveTo(body, [room[who].x, room[who].y]);
body.hand = handOf(body.stand);
settle(body);
begin(body, 'build');
return body;
}
function settle(body) {
for (const [name, goal] of Object.entries(restWish(body))) {
const springs = [body.springs[name]].flat();
[goal].flat().forEach((value, i) => Object.assign(springs[i], { value, speed: 0 }));
}
body.points = standing(body);
body.cloth.lay(clothBody(body));
}
const yawOf = (facing, turned) => (facing > 0 ? turned : Math.PI - turned);
function followWish({ springs, facing, mode }, wish, seconds) {
const isOnWall = ON_WALL.has(mode);
const goals = { ...wish, yaw: yawOf(facing, isOnWall ? FACE.rest : FACE.dash), lit: isOnWall ? 1 : 0 };
for (const [name, goal] of Object.entries(goals)) {
const all = [springs[name]].flat();
[goal].flat().forEach((value, i) => follow(all[i], value, { ...RATES[name], seconds }));
}
}
function clothBody(body) {
const { points, springs, time, calm } = body;
const yaw = springs.yaw.value;
return { trunk: trunkOf(body), neck: points.neck, ahead: Math.cos(yaw), open: Math.sin(yaw), time: calm ? 0 : time };
}
function scarfOf({ who }, scarf) {
if (who !== 'hero' || !scarf?.worn) return PLAIN;
return { steps: Math.max(1, grownBy(scarf.won ?? 0)), worn: scarf.worn, ready: Boolean(scarf.ready) };
}
function wear(body, scarf) {
const { steps } = body.scarf;
body.scarf = scarfOf(body, scarf);
if (body.scarf.steps === steps) return;
body.cloth = createHeroCloth(body.scarf.steps);
body.cloth.lay(clothBody(body));
}
function step(body, seconds, sight) {
wear(body, sight.scarf);
if (seconds <= 0 || sight.waits) return;
Object.assign(body, { calm: sight.calm, time: body.time + seconds });
stepMode(body, seconds, sight.hole);
stepIdle(body, seconds);
followWish(body, wishOf(body, sight), seconds);
body.points = heldBack(body.points, pointsNow(body), FASTEST * body.hurry * seconds);
body.cloth.step(seconds, clothBody(body), ON_WALL.has(body.mode) ? body.stand : null);
}
function paleOf({ room, calm, time }) {
if (room.grace <= 0 || room.over) return 0;
return calm ? SAFE.calm : SAFE.most * Math.sin(time * SAFE.rate) ** 2;
}
function faceOf({ springs, idle }) {
const turn = springs.yaw.value + GLANCE * idle.weight.value;
return { ahead: Math.cos(turn), open: Math.sin(turn) };
}
function placesOf(body) {
const held = heldAt(body);
return { held, chest: mixPoint(held, mixPoint(body.points.hip, body.points.neck, 1 / 2), GROWN) };
}
function poseOf(body) {
const { mode, since, calm, points, springs, stand, cloth, idle } = body;
if (mode === 'gone') return null;
const skeleton = skeletonOf(body);
const { crown, ahead } = skeleton;
return {
...skeleton, ...placesOf(body), mode, since, stand, at: points.hip,
points: { ...points, look: moved(points.head, crown.way, FACE.out * ahead) },
tails: cloth.tails, coat: cloth.coat, lit: springs.lit.value, grounded: ON_WALL.has(mode) ? 1 : 0, whole: wholeOf(body),
size: sizeOf(body), pale: paleOf(body), blinks: mode === 'fall' || (!calm && idle.shut > 0),
face: faceOf(body), gaze: idle.gaze.map(({ value }) => value), droop: droopOf(body),
};
}
function createHero(room, who) {
const body = createBody(room, who);
return {
hear: (event) => hear(body, event),
step: (seconds, sight) => step(body, seconds, sight),
pose: () => poseOf(body),
draw({ ctx, shift }) {
const pose = poseOf(body);
if (pose) drawHero(ctx, body, { ...pose, shift });
},
};
}
},
'src/view/cast/hero/wishes.js': ($out, $need, $part, $here) => {
Object.assign($out, { restWish, wishOf });
const { hold } = $need('src/view/cast/springs.js');
const { along, wayTo } = $need('src/view/cast/ways.js');
const FACE = { rest: 0.92, dash: 0.45, out: 0.12, least: 0.12 };
const FOE = { aside: 1.1, tilt: 0.6, least: -0.15, most: 0.6 };
const DUCK = { near: 1.1, far: 2.1, crouch: 0.85 };
const READY = 0.95;
const CHEER = { crouch: -0.25, tilt: 0.55, aside: 0.07, high: 0.36, blade: 0.5, palm: 0.26, low: -0.2 };
const LANDED = 1.2;
const REST = { lean: 0.07, wide: 0.17, fore: 0.1, high: -0.3 };
const AIM = { crouch: 0.8, lean: 0.5, most: 0.6, reach: 0.34, blade: 0.46, back: 0.26, wide: 0.12, high: -0.16 };
const LOOK_UP = { dash: 1.15, least: -0.2, most: 0.95 };
const nearestTo = (point, foes) => {
const far = ({ x: left, y: top }) => Math.hypot(left - point[0], top - point[1]);
const [nearest] = [...foes].sort((one, other) => far(one) - far(other));
return nearest ? { way: wayTo(point, [nearest.x, nearest.y]), far: far(nearest) } : null;
};
const inStand = ({ way, up }, vector) => [along(vector, way), along(vector, up)];
const heightOf = (stand, vector) => {
const [aside, high] = inStand(stand, vector);
return Math.atan2(high, Math.abs(aside));
};
const headOf = ({ stand, points }) => points?.head ?? stand.at;
function faceFoe(body) {
const nearest = nearestTo(headOf(body), body.room.foes);
if (!nearest) return;
const [aside] = inStand(body.stand, nearest.way);
if (Math.abs(aside) > FOE.aside) body.facing = Math.sign(aside);
}
function restWish(body) {
const { springs, stand, room } = body;
const [ahead, open] = [Math.cos(springs.yaw.value), Math.sin(springs.yaw.value)];
const nearest = nearestTo(headOf(body), room.foes);
const duck = nearest ? hold((DUCK.far - nearest.far) / (DUCK.far - DUCK.near), 0, 1) : 0;
return {
crouch: DUCK.crouch * duck, lean: REST.lean * ahead,
tilt: nearest ? hold(heightOf(stand, nearest.way) * FOE.tilt, FOE.least, FOE.most) : 0,
grip: [REST.fore * ahead - REST.wide * open, REST.high], palm: [REST.fore * ahead + REST.wide * open, REST.high], blade: [0, 0],
};
}
function aimWish(body, dir) {
const [aside, high] = inStand(body.stand, dir);
if (Math.abs(aside) > FACE.least) body.facing = Math.sign(aside);
const lean = hold(Math.atan2(aside, high) * AIM.lean, -AIM.most, AIM.most);
return {
crouch: AIM.crouch, lean, tilt: hold(heightOf(body.stand, dir) + Math.abs(lean), LOOK_UP.least, LOOK_UP.most),
grip: [aside * AIM.reach, high * AIM.reach], blade: [aside * AIM.blade, high * AIM.blade],
palm: [-aside * AIM.back - body.facing * AIM.wide, AIM.high],
};
}
function cheerWish(body) {
const { facing } = body;
return {
...restWish(body), crouch: CHEER.crouch, tilt: CHEER.tilt, grip: [facing * CHEER.aside, CHEER.high], blade: [0, CHEER.blade],
palm: [-facing * CHEER.palm, CHEER.low],
};
}
function readyWish(body, paths) {
const path = paths.find(({ who }) => who === body.who);
if (path) return aimWish(body, path.dir);
if (body.mode === 'stand') faceFoe(body);
return restWish(body);
}
function wishOf(body, { aim, hole, cheers }) {
if (cheers) return cheerWish(body);
if (body.wonFor !== null) return hole ? { ...restWish(body), crouch: READY } : cheerWish(body);
if (body.mode === 'dash') return { ...restWish(body), tilt: LOOK_UP.dash };
if (body.mode === 'build') return restWish(body);
const wish = readyWish(body, aim.preview?.paths ?? []);
return body.mode === 'stand' ? wish : { ...wish, crouch: LANDED };
}
Object.assign($out, { FACE, LANDED });
},
'src/view/cast/hero/skeleton.js': ($out, $need, $part, $here) => {
Object.assign($out, { skeletonOf });
const { fold } = $need('src/view/cast/bones.js');
const { hold } = $need('src/view/cast/springs.js');
const { moved, unitOf, wayTo } = $need('src/view/cast/ways.js');
const { BONES } = $need('src/view/cast/hero/poses.js');
const SHOULDER = { down: 0.07, wide: 0.13 };
const HIP = 0.07;
const SIDEWAYS = 1.6;
function frameOf(hand, from, to) {
const up = unitOf(wayTo(from, to));
return { at: from, way: [up[1] * hand, -up[0] * hand], up };
}
function tilted({ at, way, up }, angle) {
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
return { at, way: moved([way[0] * cos, way[1] * cos], up, sin), up: moved([up[0] * cos, up[1] * cos], way, -sin) };
}
const limb = ([root, tip], { bone, bulge }) => ({ root, joint: fold(root, tip, { bone, bulge }), tip, bone });
function limbsOf(points, trunk, { hand, ahead, open }) {
const shoulder = moved(points.neck, trunk.up, -SHOULDER.down);
const [arm, leg] = [{ bone: BONES.arm, bulge: -ahead * hand }, { bone: BONES.leg, bulge: ahead * hand }];
return {
grip: limb([moved(shoulder, trunk.way, -SHOULDER.wide * open), points.grip], arm),
palm: limb([moved(shoulder, trunk.way, SHOULDER.wide * open), points.palm], arm),
left: limb([moved(points.hip, trunk.way, -HIP), points.left], leg),
right: limb([moved(points.hip, trunk.way, HIP), points.right], leg),
};
}
const trunkOf = ({ hand, points }) => frameOf(hand, points.hip, points.neck);
function skeletonOf(body) {
const { hand, points, springs } = body;
const [ahead, open] = [Math.cos(springs.yaw.value), Math.sin(springs.yaw.value)];
const trunk = trunkOf(body);
const straight = { ...frameOf(hand, points.neck, points.head), at: points.head };
const crown = tilted(straight, springs.tilt.value * hold(ahead * SIDEWAYS, -1, 1));
return { trunk, crown, limbs: limbsOf(points, trunk, { hand, ahead, open }), ahead, open };
}
Object.assign($out, { trunkOf });
},
'src/view/cast/hero/poses.js': ($out, $need, $part, $here) => {
Object.assign($out, { standPoints, dashPoints, turnBetween, airPoints, heldBack });
const { hold, mix, mixPoint, nearestTurn, smooth } = $need('src/view/cast/springs.js');
const { placeOn } = $need('src/view/cast/wall.js');
const { along, angleOf, moved, turnWay, wayTo } = $need('src/view/cast/ways.js');
const BODY = { spine: 0.38, neck: 0.22, foot: 0.19 };
const BONES = { arm: 0.21, leg: 0.25 };
const GROWN = 1.2;
const SEAT = { high: 0.44, sink: 0.2, back: 0.1 };
const HEAD_AHEAD = 0.05;
const WEIGHT = { aside: 0.07, sink: 0.02, lean: 0.09 };
const HIP_BREATH = 0.35;
const ARROW = {
tip: { behind: 0, aside: 0 },
grip: { behind: 0.74, aside: 0 },
head: { behind: 0.98, aside: 0.1 },
neck: { behind: 1.13, aside: 0.02 },
hip: { behind: 1.5, aside: 0 },
palm: { behind: 1.5, aside: 0.24 },
left: { behind: 1.98, aside: 0.1 },
right: { behind: 1.9, aside: -0.09 },
};
const BENT = {
neck: { fore: 0, aside: 0 },
hip: { fore: 0.13, aside: -0.34 },
head: { fore: -0.22, aside: 0.08 },
grip: { fore: -0.42, aside: 0.16 },
palm: { fore: -0.37, aside: -0.04 },
left: { fore: -0.32, aside: -0.76 },
right: { fore: -0.4, aside: -0.62 },
tip: { fore: -0.52, aside: 0.61 },
};
const LIMP = {
hip: { fore: 0, aside: 0 },
neck: { fore: 0.36, aside: 0.06 },
head: { fore: 0.52, aside: 0.2 },
grip: { fore: 0.34, aside: -0.3 },
palm: { fore: 0.12, aside: 0.32 },
left: { fore: -0.42, aside: 0.16 },
right: { fore: -0.44, aside: -0.1 },
tip: { fore: 0.34, aside: -0.3 },
};
const LAUNCH = 0.06;
const KICK = { size: 0.07, rate: 1.1 };
const NAMES = Object.keys(ARROW);
const onAll = (pointOf) => Object.fromEntries(NAMES.map((name) => [name, pointOf(name)]));
const laidOut = (table, at, { way, side }) => (
onAll((name) => moved(moved(at, way, table[name].fore), side, table[name].aside))
);
function trunkOf({ crouch, lean, ahead, lift, weight }) {
const tipped = lean - WEIGHT.lean * weight;
const aside = WEIGHT.aside * weight - SEAT.back * Math.sin(lean);
const seat = SEAT.high - SEAT.sink * crouch - WEIGHT.sink * Math.abs(weight);
const hip = [aside, seat + lift * HIP_BREATH];
const spine = [Math.sin(tipped), Math.cos(tipped)];
const neck = moved([aside, seat + lift], spine, BODY.spine);
const head = moved(neck, spine, BODY.neck);
return { hip, neck, head: [head[0] + HEAD_AHEAD * ahead, head[1]] };
}
function standPoints({ wall, place, stand }, look) {
const { hip, neck, head } = trunkOf(look);
const grip = moved(neck, look.grip, 1);
const inRoom = { hip, neck, head, grip, palm: moved(neck, look.palm, 1), tip: moved(grip, look.blade, 1) };
const points = Object.fromEntries(Object.entries(inRoom).map(([name, point]) => [name, placeOn(stand, point)]));
return { ...points, left: wall.pointAt(place - BODY.foot), right: wall.pointAt(place + BODY.foot) };
}
function dashPoints(base, { from, dir }, { done, since, back }) {
const side = [-dir[1] * back, dir[0] * back];
const laid = smooth(since / LAUNCH);
return onAll((name) => {
const { behind, aside } = ARROW[name];
const start = wayTo(from, base[name]);
const far = Math.max(along(start, dir), done - behind);
const swing = name === 'left' || name === 'right' ? KICK.size * Math.sin(done * KICK.rate) : 0;
const off = name === 'tip' ? 0 : mix(along(start, side), aside + swing, laid);
return moved(moved(from, dir, far), side, off);
});
}
const bentPoints = (at, frame) => laidOut(BENT, at, frame);
const limpPoints = (at, frame) => laidOut(LIMP, at, frame);
const carriedTo = (points, hip) => onAll((name) => moved(hip, wayTo(points.hip, points[name]), 1));
const spineOf = ({ hip, neck }) => angleOf(wayTo(hip, neck));
function turnBetween(base, goal) {
const start = spineOf(base);
return nearestTurn(start, spineOf(goal)) - start;
}
function airPoints(base, goal, { done, turn, tuck, rise = [0, 0] }) {
const [start, end] = [spineOf(base), spineOf(goal)];
const angle = mix(start, nearestTurn(start + turn, end), hold(done, 0, 1));
const arch = Math.sin(Math.PI * hold(done, 0, 1));
const hip = moved(mixPoint(base.hip, goal.hip, smooth(done)), rise, arch);
const size = 1 - tuck * arch;
return onAll((name) => {
const first = turnWay(wayTo(base.hip, base[name]), -start);
const last = turnWay(wayTo(goal.hip, goal[name]), -end);
return moved(hip, turnWay(mixPoint(first, last, smooth(done)), angle), size);
});
}
function heldBack(last, goal, most) {
return onAll((name) => {
const gap = Math.hypot(...wayTo(last[name], goal[name]));
return gap <= most ? goal[name] : mixPoint(last[name], goal[name], most / gap);
});
}
Object.assign($out, { BODY, BONES, GROWN, bentPoints, limpPoints, carriedTo });
},
'src/view/cast/bones.js': ($out, $need, $part, $here) => {
Object.assign($out, { bend, fold });
const { hold } = $need('src/view/cast/springs.js');
const NEARLY = 0.999;
const TINY = 1e-6;
function bend(root, tip, { upper, lower }) {
const [ahead, deep] = [tip[0] - root[0], tip[2] - root[2]];
const flat = Math.max(TINY, Math.hypot(ahead, deep));
const drop = tip[1] - root[1];
const far = Math.hypot(flat, drop);
const span = hold(far, Math.abs(upper - lower) + TINY, (upper + lower) * NEARLY);
const [out, down] = [flat / far, drop / far];
const part = (span * span + upper * upper - lower * lower) / (2 * span);
const high = Math.sqrt(Math.max(0, upper * upper - part * part));
const at = (wide, rise) => [root[0] + (ahead / flat) * wide, root[1] + rise, root[2] + (deep / flat) * wide];
return { joint: at(out * part - down * high, down * part + out * high), tip: at(out * span, down * span) };
}
function fold(root, tip, { bone, bulge }) {
const [dx, dy] = [(tip[0] - root[0]) / 2, (tip[1] - root[1]) / 2];
const half = Math.max(TINY, Math.hypot(dx, dy));
const out = (bulge * Math.sqrt(Math.max(0, bone * bone - half * half))) / half;
return [root[0] + dx - dy * out, root[1] + dy + dx * out];
}
},
'src/view/cast/hero/modes.js': ($out, $need, $part, $here) => {
Object.assign($out, { standing, begin, moveTo, stepMode, wholeOf });
const { hold, mix, mixPoint, smooth } = $need('src/view/cast/springs.js');
const { along, moved, turnWay, unitOf, wayTo } = $need('src/view/cast/ways.js');
const { breathOf } = $need('src/view/cast/hero/idle.js');
const { airPoints, bentPoints, carriedTo, dashPoints, limpPoints, standPoints, turnBetween } = $need('src/view/cast/hero/poses.js');
const { FACE, LANDED } = $need('src/view/cast/hero/wishes.js');
const FULL_TURN = Math.PI * 2;
const STANCE = 0.35;
const BUILD = { seconds: 0.3 };
const LAND = { seconds: 0.17, stick: 0.07, tuck: 0.2 };
const TUMBLE = { least: 0.28, speed: 36, tuck: 0.3, rise: 0.9 };
const BLOW = { near: 1.3, up: 1, aside: 0.5, thrown: 0.4, flight: -0.5 };
const SNATCH = 2.5;
const FALL = { seconds: 0.95, still: 0.5, far: 0.9, turn: 0.9, whole: 0.3 };
const LEAP = { from: 0.3, seconds: 0.28, tuck: 0.25, small: 0.13, loose: 0.1 };
const NEARLY_BACK = 2.5;
const LEANING = 0.1;
const valuesOf = (springs) => springs.map(({ value }) => value);
const backwards = ({ facing, hand }) => -facing * hand;
function standing(body) {
const { crouch, lean, yaw, grip, palm, blade } = body.springs;
return standPoints(body, {
crouch: crouch.value, lean: lean.value, ahead: Math.cos(yaw.value), lift: breathOf(body), weight: body.idle.weight.value,
grip: valuesOf(grip), palm: valuesOf(palm), blade: valuesOf(blade),
});
}
const arrow = ({ base, since, facing, hand }, path, done) => dashPoints(base, path, { done, since, back: facing * hand });
function landing(body) {
const { base, since, turn } = body;
const goal = standing(body);
const loose = smooth((since - LAND.stick) / (LAND.seconds - LAND.stick));
const points = airPoints(base, goal, { done: since / LAND.seconds, turn, tuck: LAND.tuck });
return { ...points, tip: mixPoint(base.tip, goal.tip, loose) };
}
function tumbling(body) {
const { base, since, turn, lasts, stand } = body;
const rise = [stand.up[0] * TUMBLE.rise, stand.up[1] * TUMBLE.rise];
return airPoints(base, standing(body), { done: since / lasts, turn, tuck: TUMBLE.tuck, rise });
}
const falling = ({ base, goal, since, turn }) => airPoints(base, goal, { done: since / FALL.still, turn, tuck: 0 });
const leaping = ({ base, goal, since, turn }) => airPoints(base, goal, { done: since / LEAP.seconds, turn, tuck: LEAP.tuck });
const MODES = {
build: { pointsOf: standing, lasts: BUILD.seconds, next: 'stand' },
stand: { pointsOf: standing },
dash: { pointsOf: (body) => arrow(body, body.path, body.path.done ?? 0) },
land: { pointsOf: landing, lasts: LAND.seconds, next: 'stand' },
tumble: { pointsOf: tumbling, next: 'stand' },
fall: { pointsOf: falling, lasts: FALL.seconds, next: 'gone' },
leap: { pointsOf: leaping, lasts: LEAP.seconds, next: 'gone' },
gone: { pointsOf: ({ points }) => points },
};
function begin(body, mode, more = {}) {
Object.assign(body, { mode, since: 0, base: body.points, lasts: MODES[mode].lasts ?? Infinity, hurry: 1 }, more);
}
const pointsNow = (body) => MODES[body.mode].pointsOf(body);
function moveTo(body, point) {
body.place = body.wall.placeOf(point);
body.stand = body.wall.standAt(body.place, STANCE);
}
const pathOf = ({ who }, paths) => paths.find((path) => path.who === who);
function faceAfter(body, { to, dir }) {
const { way } = body.wall.standAt(body.wall.placeOf(to), STANCE);
const ahead = along(dir, way);
if (Math.abs(ahead) > FACE.least) body.facing = Math.sign(ahead);
}
function swingOf(body, base) {
const turn = turnBetween(base, standing(body));
const sense = -backwards(body);
const isWrongWay = Math.abs(turn) > NEARLY_BACK && Math.sign(turn) !== sense;
return isWrongWay ? turn + sense * FULL_TURN : turn;
}
function pushOf({ stand, points }, place, path) {
if (path) return [-path.dir[0], -path.dir[1]];
const away = Math.sign(along(wayTo(place, points.hip), stand.way)) || 1;
return unitOf(moved([stand.up[0] * BLOW.up, stand.up[1] * BLOW.up], stand.way, away * BLOW.aside));
}
function bentBy(body, place, path) {
const { hip, neck } = body.points;
const way = pushOf(body, place, path);
const side = [-way[1], way[0]];
const lean = along(wayTo(hip, neck), side);
const sense = Math.abs(lean) > LEANING ? Math.sign(lean) : -backwards(body);
const at = moved(neck, way, path ? BLOW.flight : BLOW.thrown);
return bentPoints(at, { way, side: [side[0] * sense, side[1] * sense] });
}
const isStruck = ({ points }, place, path) => Math.hypot(...wayTo(path?.head ?? points.hip, place)) < BLOW.near;
const HEARD = {
dash(body, { paths }) {
const path = pathOf(body, paths);
begin(body, 'dash', { path, hurry: body.mode === 'tumble' ? SNATCH : 1 });
faceAfter(body, path);
},
cut(body, { paths }) {
const path = pathOf(body, paths);
const base = arrow(body, path, path.length);
moveTo(body, path.to);
Object.assign(body.springs.crouch, { value: LANDED, speed: 0 });
begin(body, 'land', { base, turn: swingOf(body, base) });
},
hit(body, { x: left, y: top, paths }) {
const [place, path] = [[left, top], paths && pathOf(body, paths)];
const base = isStruck(body, place, path) ? bentBy(body, place, path) : body.points;
const goal = standing(body);
const lasts = Math.max(TUMBLE.least, Math.hypot(...wayTo(base.hip, goal.hip)) / TUMBLE.speed);
begin(body, 'tumble', { base, lasts, turn: turnBetween(base, goal) + backwards(body) * FULL_TURN });
},
lost(body) {
const { base } = body;
const way = turnWay(unitOf(wayTo(base.hip, base.neck)), backwards(body) * FALL.turn);
const hip = moved(base.hip, unitOf(wayTo(base.head, base.hip)), FALL.far);
const goal = limpPoints(hip, { way, side: [-way[1], way[0]] });
begin(body, 'fall', { base, goal, turn: turnBetween(base, goal) });
},
won(body) {
body.wonFor = 0;
},
};
const hear = (body, event) => HEARD[event.type]?.(body, event);
function stepMode(body, seconds, hole) {
body.since += seconds;
if (body.wonFor !== null) body.wonFor += seconds;
if (body.since >= body.lasts) begin(body, MODES[body.mode].next);
if (body.mode !== 'stand' || !hole || body.wonFor === null || body.wonFor < LEAP.from) return;
begin(body, 'leap', { goal: carriedTo(body.points, hole), turn: backwards(body) * FULL_TURN });
}
function wholeOf({ mode, since }) {
if (mode === 'build') return hold(since / BUILD.seconds, 0, 1);
if (mode === 'fall') return hold(1 - (since - FALL.whole) / (FALL.seconds - FALL.whole), 0, 1);
return 1;
}
const HOLDS = {
dash: ({ points }) => points.tip,
tumble: ({ points, stand, since, lasts }) => mixPoint(points.hip, stand.at, smooth(since / lasts)),
fall: ({ points }) => points.hip,
leap: ({ points, stand, since }) => mixPoint(stand.at, points.hip, smooth(since / LEAP.loose)),
};
const heldAt = (body) => HOLDS[body.mode]?.(body) ?? body.stand.at;
const sizeOf = ({ mode, since }) => (mode === 'leap' ? mix(1, LEAP.small, hold(since / LEAP.seconds, 0, 1) ** 2) : 1);
Object.assign($out, { pointsNow, hear, heldAt, sizeOf });
},
'src/view/cast/hero/idle.js': ($out, $need, $part, $here) => {
Object.assign($out, { createIdle, breathOf, stepIdle, droopOf });
const { seeded } = $need('src/core/random.js');
const { createSpring, follow, mix } = $need('src/view/cast/springs.js');
const { along, unitOf, wayTo } = $need('src/view/cast/ways.js');
const BREATH = { size: 0.052, rate: 2.2, drift: 0.55, slow: 0.53 };
const SEEDS = { hero: 5, twin: 11 };
const BLINK = { least: 2.05, most: 3.85, shut: 0.13 };
const SHIFT = { least: 3.1, most: 4.8 };
const WEIGHT = { rate: 4 };
const DRAG = { rate: 4.5, damping: 0.5, gain: 2, sway: 0.05 };
const GAZE = { across: 0.035, up: 0.04, rate: 14 };
const between = (random, { least, most }) => mix(least, most, random());
function createIdle(who) {
const random = seeded(SEEDS[who]);
return {
random, blinkIn: between(random, BLINK), shut: 0, side: 1, shiftIn: between(random, SHIFT),
weight: createSpring(), drag: createSpring(), gaze: [createSpring(), createSpring()],
};
}
function breathOf({ calm, time }) {
if (calm) return 0;
return BREATH.size * Math.sin(time * BREATH.rate + BREATH.drift * Math.sin(time * BREATH.slow));
}
function countBlink(idle, seconds) {
idle.shut = Math.max(0, idle.shut - seconds);
idle.blinkIn -= seconds;
if (idle.blinkIn > 0) return;
idle.shut = BLINK.shut;
idle.blinkIn += between(idle.random, BLINK);
}
function countShift(idle, seconds) {
idle.shiftIn -= seconds;
if (idle.shiftIn > 0) return;
idle.side = -idle.side;
idle.shiftIn += between(idle.random, SHIFT);
}
function sightOf({ room, stand, points }) {
const seen = room.foes.filter((foe) => !room.spec.dark || foe.seen > 0);
const ways = seen.map(({ x, y }) => wayTo(points.head, [x, y]));
const [nearest] = ways.sort((one, other) => Math.hypot(...one) - Math.hypot(...other));
if (!nearest) return [0, 0];
const way = unitOf(nearest);
return [along(way, stand.way) * GAZE.across, along(way, stand.up) * GAZE.up];
}
function stepIdle(body, seconds) {
const { idle, calm, mode } = body;
countBlink(idle, seconds);
countShift(idle, seconds);
if (calm) Object.assign(idle.weight, { value: 0, speed: 0 });
else follow(idle.weight, mode === 'stand' ? idle.side : 0, { rate: WEIGHT.rate, seconds });
follow(idle.drag, breathOf(body), { ...DRAG, seconds });
sightOf(body).forEach((goal, i) => follow(idle.gaze[i], goal, { rate: GAZE.rate, seconds }));
}
function droopOf(body) {
const { drag, weight } = body.idle;
if (body.calm) return [0, 0];
return [-weight.speed * DRAG.sway, (drag.value - breathOf(body)) * DRAG.gain];
}
},
'src/view/cast/hero/draw.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawHero });
const { COLOURS, powerColour } = $need('src/view/palette.js');
const { TURN, traceCircle } = $need('src/view/room/trace.js');
const { createRamp, drawLimb, drawRibbon, drawShell, drawTube, mixColour, traceBones, traceSoft, useBodyFrame } = $need('src/view/cast/ink.js');
const { hold, mix, mixPoint } = $need('src/view/cast/springs.js');
const { moved, wayTo } = $need('src/view/cast/ways.js');
const { coatOutline, drawOutline, hoodOutline, toeOf } = $need('src/view/cast/hero/figure.js');
const { drawInPixels } = $need('src/view/cast/hero/pixels.js');
const { GROWN } = $need('src/view/cast/hero/poses.js');
const LOOKS = {
hero: {
line: COLOURS.ink,
rim: createRamp(COLOURS.teal, COLOURS.ink), cloth: '#0d6a62', fold: '#19d3b0', limb: createRamp('#0c6f66', '#15b89b'), pixel: createRamp('#0f8f7f', COLOURS.teal),
},
twin: {
line: '#d9ccff',
rim: createRamp(COLOURS.violet, COLOURS.ink), cloth: '#43328c', fold: '#8a72e8', limb: createRamp('#46389a', '#7a60d6'), pixel: createRamp('#6250b8', COLOURS.violet),
},
};
const FACE_COLOUR = '#04070d';
const RIM = 0.06;
const LIMB = { arm: 0.1, leg: 0.12, casing: 0.07, hand: 0.066, foot: 0.13 };
const SCARF = { root: 0.15, tip: 0.05, knot: 0.1 };
const POWER_SCARF = { wider: 0.1, dark: 0.7, tip: 0.8, rate: 0.55, long: 0.2, thin: 0.55 };
const SEAM = { width: 0.032, drop: 0.05 };
const OPENING = { ahead: 0.09, high: -0.03, thin: 0.13, front: 0.19, tall: 0.17, line: 0.03 };
const EYES = { ahead: 0.13, side: 0.09, high: -0.02, wide: 0.042, tall: 0.072, shut: 0.14, slant: 0.3 };
const BLADE = { least: 0.05, glow: 0.15, core: 0.065 };
const LIGHT = { reach: 0.95, width: 0.22, least: 0.04, parts: 12 };
const nearness = (ahead) => (1 + ahead) / 2;
function drawWallLight(ctx, { wall, place, lit }, colour) {
if (lit < LIGHT.least) return;
const turns = Array.from({ length: LIGHT.parts + 1 }, (_, i) => (Math.PI * i) / LIGHT.parts);
const points = turns.map((turn) => wall.pointAt(place - Math.cos(turn) * LIGHT.reach * lit));
drawLimb(ctx, points, { widths: turns.map((turn) => LIGHT.width * Math.sin(turn)), colour, casing: 0 });
}
function dot(ctx, at, { radius, colour }) {
ctx.fillStyle = colour;
traceCircle(ctx, at, radius);
ctx.fill();
}
function drawArm(ctx, { root, joint, tip }, { colour, light }) {
drawTube(ctx, [root, joint, tip], { width: LIMB.arm, colour, casing: LIMB.casing });
dot(ctx, tip, { radius: LIMB.hand, colour: light });
}
function drawLeg(ctx, leg, { pose, colour }) {
drawTube(ctx, [leg.root, leg.joint, leg.tip], { width: LIMB.leg, colour, casing: LIMB.casing });
drawTube(ctx, [leg.tip, toeOf(leg, pose)], { width: LIMB.foot, colour, casing: 0 });
}
function drawCoat(ctx, pose, look) {
traceSoft(ctx, coatOutline(pose));
drawShell(ctx, { shell: look.cloth, rim: look.rim, width: RIM });
const seam = (point) => moved(point, pose.trunk.way, SEAM.width * 2 * pose.ahead);
traceBones(ctx, [seam(pose.points.neck), seam(moved(pose.points.hip, pose.trunk.up, SEAM.drop))]);
Object.assign(ctx, { strokeStyle: look.fold, lineWidth: SEAM.width });
ctx.stroke();
}
function drawBlade(ctx, { points }, colour) {
if (Math.hypot(...wayTo(points.grip, points.tip)) < BLADE.least) return;
ctx.lineCap = 'round';
traceBones(ctx, [points.grip, points.tip]);
for (const [strokeStyle, lineWidth] of [[colour, BLADE.glow], [COLOURS.ink, BLADE.core]]) {
Object.assign(ctx, { strokeStyle, lineWidth });
ctx.stroke();
}
}
function drawFace(ctx, { face: { ahead, open }, gaze, blinks }, look) {
const { thin, front, tall, line } = OPENING;
ctx.beginPath();
ctx.ellipse(OPENING.ahead * ahead, OPENING.high, mix(thin, front, open), tall, 0, 0, TURN);
drawShell(ctx, { shell: FACE_COLOUR, rim: look.fold, width: line });
ctx.fillStyle = COLOURS.ink;
for (const side of [-1, 1]) {
ctx.beginPath();
const left = EYES.ahead * ahead + side * EYES.side * open + gaze[0];
ctx.ellipse(left, EYES.high + gaze[1], EYES.wide, EYES.tall * (blinks ? EYES.shut : 1), -side * EYES.slant, 0, TURN);
ctx.fill();
}
}
function drawHead(ctx, pose, look) {
ctx.save();
useBodyFrame(ctx, pose.crown);
traceSoft(ctx, hoodOutline(pose));
drawShell(ctx, { shell: look.cloth, rim: look.rim, width: RIM });
drawFace(ctx, pose, look);
ctx.restore();
}
const darkColours = new Map();
function darkOf(name) {
if (!darkColours.has(name)) darkColours.set(name, mixColour(powerColour(name), COLOURS.bg, POWER_SCARF.dark));
return darkColours.get(name);
}
function scarfLook({ scarf, calm, time }, rim) {
if (!scarf.steps) return { ...SCARF, colour: rim, lit: false, band: null };
const wide = 1 + POWER_SCARF.wider * scarf.steps;
return {
root: SCARF.root * wide, tip: SCARF.tip * wide, knot: SCARF.knot * wide, lit: scarf.ready,
colour: scarf.ready ? powerColour(scarf.worn) : darkOf(scarf.worn),
band: scarf.ready && !calm ? (time * POWER_SCARF.rate) % 1 : null,
};
}
function pointAlong(tail, done) {
const place = hold(done, 0, 1) * (tail.length - 1);
const before = Math.min(tail.length - 2, Math.floor(place));
return mixPoint(tail[before], tail[before + 1], place - before);
}
function drawBand(ctx, tail, { root, tip, band }) {
const head = band * (1 + POWER_SCARF.long);
traceBones(ctx, [pointAlong(tail, head - POWER_SCARF.long), pointAlong(tail, head)]);
Object.assign(ctx, { lineCap: 'round', strokeStyle: COLOURS.ink, lineWidth: mix(root, tip, hold(head, 0, 1)) * POWER_SCARF.thin });
ctx.stroke();
}
function drawScarf(ctx, tails, scarf) {
for (const tail of tails) drawRibbon(ctx, tail, scarf);
if (!scarf.lit) return;
ctx.beginPath();
for (const [left, top] of tails.map((tail) => tail.at(-1))) {
ctx.moveTo(left, top);
ctx.arc(left, top, scarf.tip * POWER_SCARF.tip, 0, TURN);
}
ctx.fillStyle = COLOURS.ink;
ctx.fill();
if (scarf.band !== null) drawBand(ctx, tails[0], scarf);
}
function drawBody(ctx, pose, look) {
const { limbs, tails, ahead, points } = pose;
const near = nearness(ahead);
const shade = (part) => ({ pose, colour: look.limb(part), light: look.rim });
const armed = () => {
drawBlade(ctx, pose, look.rim);
drawArm(ctx, limbs.grip, shade(near));
};
const free = () => drawArm(ctx, limbs.palm, shade(1 - near));
const [far, close] = ahead > 0 ? [free, armed] : [armed, free];
drawScarf(ctx, tails, look.scarf);
drawOutline(ctx, pose, look.line);
far();
drawLeg(ctx, limbs.left, shade(1 - near));
drawLeg(ctx, limbs.right, shade(near));
drawCoat(ctx, pose, look);
close();
dot(ctx, points.neck, { radius: look.scarf.knot, colour: look.scarf.colour });
drawHead(ctx, pose, look);
}
function sized(ctx, { at: [left, top], size }, draw) {
ctx.save();
ctx.translate(left, top);
ctx.scale(size, size);
ctx.translate(-left, -top);
draw();
ctx.restore();
}
function drawMoved(ctx, pose, look) {
const draw = () => drawBody(ctx, pose, look);
ctx.save();
if (pose.shift) ctx.translate(...pose.shift);
sized(ctx, { at: pose.held, size: GROWN }, () => {
if (pose.whole < 1) drawInPixels(ctx, pose, { draw, colourOf: look.pixel });
else sized(ctx, pose, draw);
});
ctx.restore();
}
function drawHero(ctx, body, pose) {
const colours = LOOKS[body.who];
const rim = colours.rim(pose.pale);
const look = { ...colours, rim, scarf: scarfLook(body, rim) };
ctx.save();
ctx.globalAlpha = 1;
drawWallLight(ctx, { wall: body.wall, place: body.place, lit: pose.lit * pose.whole }, look.rim);
drawMoved(ctx, pose, look);
ctx.restore();
}
},
'src/view/cast/hero/pixels.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawInPixels });
const { seeded } = $need('src/core/random.js');
const { onlyInside, useBodyFrame } = $need('src/view/cast/ink.js');
const { hold, mix } = $need('src/view/cast/springs.js');
const { moved, unitOf } = $need('src/view/cast/ways.js');
const SEED = 41;
const COUNT = 34;
const STANDING = { wide: 0.42, low: 0, high: 1.36 };
const FALLEN = { wide: 0.4, low: -0.5, high: 0.86 };
const SIZE = { least: 0.09, most: 0.17 };
const REACH = 1.2;
const STACK = { high: 0.8, wait: 0.3 };
const DRIFT = { most: 1.5, last: 0.42 };
const random = seeded(SEED);
const SQUARES = Array.from({ length: COUNT }, (_, i) => ({
aside: random() * 2 - 1, part: (i + random()) / COUNT, size: mix(SIZE.least, SIZE.most, random()),
drift: unitOf([random() * 2 - 1, random() * 2 - 1]), shade: random(),
}));
const inFrame = ({ at, way, up }, aside, high) => moved(moved(at, way, aside), up, high);
const belowLine = (frame, { low }, line) => [
inFrame(frame, -REACH, low - REACH), inFrame(frame, REACH, low - REACH), inFrame(frame, REACH, line), inFrame(frame, -REACH, line),
];
function addSquare(ctx, [left, top], size) {
ctx.fillRect(left - size / 2, top - size / 2, size, size);
}
function stackHeight({ part }, whole) {
const left = part - whole;
if (left > STACK.wait) return null;
return STACK.high * hold(left / STACK.wait, 0, 1);
}
function drawStack(ctx, { whole }, colourOf) {
for (const square of SQUARES) {
const lift = stackHeight(square, whole);
if (lift === null || square.part < whole - STACK.wait / 2) continue;
ctx.fillStyle = colourOf(square.shade);
addSquare(ctx, [square.aside * STANDING.wide, mix(STANDING.low, STANDING.high, square.part) + lift], square.size);
}
}
function drawDrift(ctx, { whole }, colourOf) {
for (const { aside, part, size, drift, shade } of SQUARES) {
const gone = (part - whole) / DRIFT.last;
if (gone <= 0 || gone >= 1) continue;
ctx.fillStyle = colourOf(shade);
const from = [aside * FALLEN.wide, mix(FALLEN.low, FALLEN.high, part)];
addSquare(ctx, moved(from, drift, DRIFT.most * gone), size * (1 - gone));
}
}
function drawInPixels(ctx, pose, { draw, colourOf }) {
const isBuild = pose.mode === 'build';
const [frame, area] = isBuild ? [pose.stand, STANDING] : [pose.trunk, FALLEN];
onlyInside(ctx, belowLine(frame, area, mix(area.low, area.high, pose.whole)), draw);
ctx.save();
useBodyFrame(ctx, frame);
(isBuild ? drawStack : drawDrift)(ctx, pose, colourOf);
ctx.restore();
}
},
'src/view/cast/hero/figure.js': ($out, $need, $part, $here) => {
Object.assign($out, { toeOf, coatOutline, hoodOutline, drawOutline });
const { COLOURS } = $need('src/view/palette.js');
const { TURN } = $need('src/view/room/trace.js');
const { addBones, addSoft } = $need('src/view/cast/ink.js');
const { mix } = $need('src/view/cast/springs.js');
const { moved, unitOf, wayTo } = $need('src/view/cast/ways.js');
const COAT = { shoulder: 0.12, drop: 0.05, notch: 0.12 };
const HOOD = { long: 0.27, front: 0.27, tall: 0.25, points: 14, tipAhead: -0.5, tipUp: 0.3, tipOpen: 0.06 };
const TOE = 0.09;
const LINES = { limb: 0.32, cloth: 0.2, edge: 0.14 };
function toeOf({ joint, tip }, { stand, ahead, grounded }) {
const flying = unitOf(wayTo(joint, tip));
const flat = [stand.way[0] * ahead, stand.way[1] * ahead];
return moved(tip, [mix(flying[0], flat[0], grounded), mix(flying[1], flat[1], grounded)], TOE);
}
function coatOutline({ points, trunk, coat: [left, right] }) {
const shoulder = (side) => moved(moved(points.neck, trunk.way, side * COAT.shoulder), trunk.up, -COAT.drop);
const [first, last] = [left.at(-1), right.at(-1)];
const middle = moved([(first[0] + last[0]) / 2, (first[1] + last[1]) / 2], trunk.up, COAT.notch);
return [shoulder(-1), ...left, first, middle, last, ...[...right].reverse(), shoulder(1)];
}
function hoodOutline({ face: { ahead, open }, droop }) {
const wide = Math.hypot(HOOD.long * ahead, HOOD.front * open);
const tip = [HOOD.tipAhead * ahead + droop[0], HOOD.tipUp + HOOD.tipOpen * open + droop[1]];
const from = Math.atan2(tip[1], tip[0]);
const round = Array.from({ length: HOOD.points - 1 }, (_, i) => {
const angle = from + ((i + 1) / HOOD.points) * TURN;
return [Math.cos(angle) * wide, Math.sin(angle) * HOOD.tall];
});
return [tip, tip, ...round];
}
function traceLimbs(ctx, pose) {
const { grip, palm, left, right } = pose.limbs;
ctx.beginPath();
for (const { root, joint, tip } of [grip, palm]) addBones(ctx, [root, joint, tip]);
for (const leg of [left, right]) addBones(ctx, [leg.root, leg.joint, leg.tip, toeOf(leg, pose)]);
}
function traceCloth(ctx, pose) {
const { at, way, up } = pose.crown;
ctx.beginPath();
addSoft(ctx, coatOutline(pose));
addSoft(ctx, hoodOutline(pose).map(([across, high]) => moved(moved(at, way, across), up, high)));
}
function strokeRound(ctx, pose, { colour, edge }) {
Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: colour });
for (const [trace, width] of [[traceLimbs, LINES.limb], [traceCloth, LINES.cloth]]) {
trace(ctx, pose);
ctx.lineWidth = width + edge;
ctx.stroke();
}
}
function drawOutline(ctx, pose, colour) {
strokeRound(ctx, pose, { colour: COLOURS.bg, edge: LINES.edge });
strokeRound(ctx, pose, { colour, edge: 0 });
}
},
'src/view/cast/hero/cloth.js': ($out, $need, $part, $here) => {
Object.assign($out, { createHeroCloth });
const { createCloth } = $need('src/view/cast/cloth.js');
const { placeOn } = $need('src/view/cast/wall.js');
const FASTEST = 16;
const SCARF = [
{ links: 5, length: 1.1, root: 24, tip: 9, damping: 0.42, fastest: FASTEST, wave: 0, drop: 0 },
{ links: 4, length: 0.78, root: 28, tip: 12, damping: 0.46, fastest: FASTEST, wave: 1.7, drop: 0 },
];
const MORE = [
{ from: 1, links: 3, length: 0.52, root: 30, tip: 13, damping: 0.48, fastest: FASTEST, wave: 3.3, drop: 0.3 },
{ from: 3, links: 3, length: 0.64, root: 26, tip: 11, damping: 0.44, fastest: FASTEST, wave: 4.6, drop: -0.24 },
];
const GROWTH = { step: 0.2, most: 5, fly: 0.12, lift: 0.35, higher: 0.1, swing: 0.15 };
const HANGS = { fly: 1, sink: 1, swing: 1 };
const TAIL = { back: 0.12, high: 0.03, ahead: 0.86, down: 0.42, front: 0.5, size: 0.11, rate: 3.4, lag: 0.9 };
const COAT = { links: 3, length: 0.36, root: 30, tip: 15, damping: 0.5, fastest: FASTEST };
const HEM = { high: 0.1, side: 0.15, front: 0.19, flare: 0.13, size: 0.034, rate: 2.3 };
const grownBy = (won) => Math.max(0, Math.min(GROWTH.most, Math.round(won)));
function tailsOf(steps) {
if (!steps) return SCARF.map((look) => ({ ...look, ...HANGS }));
const flown = {
fly: 1 + GROWTH.fly * steps, sink: 1 - GROWTH.lift - GROWTH.higher * (steps - 1), swing: 1 + GROWTH.swing * steps,
};
const looks = [...SCARF, ...MORE.filter(({ from }) => steps >= from)];
return looks.map((look) => ({ ...look, ...flown, length: look.length * (1 + GROWTH.step * steps) }));
}
const wideOf = ({ side, front }, { ahead, open }) => Math.hypot(side * ahead, front * open);
const restOf = (look, frame, pointAt) => (
Array.from({ length: look.links + 1 }, (_, i) => placeOn(frame, pointAt(i / look.links)))
);
function tailRest(look, { trunk, ahead, open, time, neck }) {
const back = TAIL.ahead * ahead * look.fly;
const down = (TAIL.down + TAIL.front * open) * look.sink + look.drop;
const share = look.length / (Math.hypot(back, down) || 1);
return restOf(look, { ...trunk, at: neck }, (part) => {
const wave = TAIL.size * look.swing * part * Math.sin(time * TAIL.rate - part / TAIL.lag * Math.PI + look.wave);
return [-TAIL.back * ahead - back * share * part, TAIL.high - down * share * part + wave];
});
}
function coatRest(side, { trunk, ahead, open, time }) {
const wide = wideOf(HEM, { ahead, open });
const sway = HEM.size * Math.sin(time * HEM.rate + side);
return restOf(COAT, trunk, (part) => [side * (wide + HEM.flare * part) + sway * part, HEM.high - COAT.length * part]);
}
function createHeroCloth(steps = 0) {
const tails = tailsOf(steps).map((look) => ({ cloth: createCloth(look), restIn: (body) => tailRest(look, body) }));
const sides = [-1, 1].map((side) => ({ cloth: createCloth(COAT), restIn: (body) => coatRest(side, body) }));
const all = [...tails, ...sides];
return {
tails: tails.map(({ cloth }) => cloth.points),
coat: sides.map(({ cloth }) => cloth.points),
lay(body) {
for (const { cloth, restIn } of all) cloth.lay(restIn(body));
},
step(seconds, body, ground) {
for (const { cloth, restIn } of all) cloth.step(seconds, restIn(body), ground);
},
};
}
Object.assign($out, { grownBy });
},
'src/view/cast/cloth.js': ($out, $need, $part, $here) => {
Object.assign($out, { createCloth });
const { mix, mixPoint } = $need('src/view/cast/springs.js');
const STEPS_PER_SECOND = 240;
const NEARLY = 1e-9;
const jointOf = (rate) => ({ x: 0, y: 0, dx: 0, dy: 0, rate });
function pull(joint, [left, top], { damping, seconds }) {
const { rate } = joint;
const brake = 2 * damping * rate;
joint.dx += (rate * rate * (left - joint.x) - brake * joint.dx) * seconds;
joint.dy += (rate * rate * (top - joint.y) - brake * joint.dy) * seconds;
joint.x += joint.dx * seconds;
joint.y += joint.dy * seconds;
}
function link(joint, before, length) {
const [dx, dy] = [joint.x - before.x, joint.y - before.y];
const share = length / Math.max(NEARLY, Math.hypot(dx, dy));
joint.x = before.x + dx * share;
joint.y = before.y + dy * share;
}
function lift(joint, { at, up }) {
const under = (at[0] - joint.x) * up[0] + (at[1] - joint.y) * up[1];
if (under <= 0) return;
joint.x += up[0] * under;
joint.y += up[1] * under;
}
function keepSpeed(joint, from, { seconds, fastest }) {
const [dx, dy] = [joint.x - from[0], joint.y - from[1]];
const speed = Math.hypot(dx, dy) / seconds;
const share = Math.min(1, fastest / Math.max(NEARLY, speed)) / seconds;
joint.dx = dx * share;
joint.dy = dy * share;
}
function moveJoint({ joints, damping, length, fastest }, place, { goal, seconds, ground }) {
const joint = joints[place];
const from = [joint.x, joint.y];
pull(joint, goal, { damping, seconds });
if (ground) lift(joint, ground);
link(joint, joints[place - 1], length);
if (ground) lift(joint, ground);
keepSpeed(joint, from, { seconds, fastest });
}
function show({ joints, points }) {
joints.forEach(({ x: left, y: top }, i) => { [points[i][0], points[i][1]] = [left, top]; });
}
function lay(strip, rest) {
strip.joints.forEach((joint, i) => Object.assign(joint, { x: rest[i][0], y: rest[i][1], dx: 0, dy: 0 }));
strip.last = rest.map((point) => [...point]);
show(strip);
}
function step(strip, { seconds, rest, ground }) {
const count = Math.max(1, Math.round(seconds * STEPS_PER_SECOND));
const from = strip.last ?? rest;
for (let i = 1; i <= count; i++) {
const goals = rest.map((point, place) => mixPoint(from[place], point, i / count));
[strip.joints[0].x, strip.joints[0].y] = goals[0];
for (let place = 1; place < goals.length; place++) moveJoint(strip, place, { goal: goals[place], seconds: seconds / count, ground });
}
strip.last = rest.map((point) => [...point]);
show(strip);
}
function createCloth({ links, length, root, tip, damping, fastest = Infinity }) {
const joints = Array.from({ length: links + 1 }, (_, i) => jointOf(mix(root, tip, i / links)));
const strip = { joints, points: joints.map(() => [0, 0]), damping, fastest, length: length / links, last: null };
return {
points: strip.points,
lay: (rest) => lay(strip, rest),
step(seconds, rest, ground = null) {
if (seconds > 0) step(strip, { seconds, rest, ground });
},
};
}
},
'src/view/scene/board.js': ($out, $need, $part, $here) => {
Object.assign($out, { createBoard });
const { BOARD, BOARD_FRAME } = $need('src/core/board.js');
const { KERNEL, ROOMS, roomById } = $need('src/core/levels.js');
const { COLOURS } = $need('src/view/palette.js');
const { createBoardHero } = $need('src/view/scene/board-hero.js');
const { createChipLight, drawKernel } = $need('src/view/scene/board-kernel.js');
const { createOpening } = $need('src/view/scene/board-open.js');
const { drawLabels } = $need('src/view/scene/board-labels.js');
const { bornOf, drawReveal, paintDark, paintSolved, useRoomFrame } = $need('src/view/scene/board-pieces.js');
const { createRing } = $need('src/view/scene/board-ring.js');
const { createStars } = $need('src/view/scene/board-stars.js');
const { chipInEnding, drawEndingLight, lightInEnding } = $need('src/view/scene/map-ending.js');
const { evenly, line, outline, paint } = $need('src/view/scene/pen.js');
const { drawWaves } = $need('src/view/scene/waves.js');
const PIECES = [...ROOMS, KERNEL];
const ORIGIN = [0, 0];
const TABLE = { colour: '#050a13', rim: 0.06 };
const UNSEEN = new Set(['room', 'lock']);
function statusOf(pen, room) {
const born = bornOf(pen, room);
const { pending, open } = pen.state.board;
const shows = open.includes(room.id) ? born : 0;
return { born: shows, pending: pending.includes(room.id) };
}
function paintPiece(pen, room, opening) {
useRoomFrame(pen, room);
if (opening.shut() === room.id) {
paintDark(pen, room, { born: 1, pending: true, shut: true });
paintSolved(pen, room, { part: opening.light() });
evenly(pen, ORIGIN, () => opening.draw(pen));
} else if (pen.state.board.solved.includes(room.id)) paintSolved(pen, room, { light: lightInEnding(pen.state, room) });
else paintDark(pen, room, statusOf(pen, room));
}
function paintTable(pen) {
pen.stage.useFrame(BOARD_FRAME);
outline(pen.ctx, BOARD);
if (!pen.stage.world) paint(pen.ctx, TABLE.colour);
evenly(pen, ORIGIN, () => line(pen.ctx, { colour: COLOURS.edge, width: TABLE.rim }));
}
function solvedIn(opening, { board }) {
const shut = opening.clicked() ? null : opening.shut();
return shut ? board.solved.filter((id) => id !== shut) : board.solved;
}
function lightOf(opening, id, state) {
if (opening.shut() === id) return opening.light();
return state.board.solved.includes(id) ? lightInEnding(state, roomById(id)) : 0;
}
function isComplete(opening, state) {
return state.board.open.includes(KERNEL.id) && solvedIn(opening, state).length === ROOMS.length;
}
function boardPen(pen, opening) {
return { ...pen, solved: solvedIn(opening, pen.state), fresh: opening.fresh() };
}
function drawBoard(parts, pen) {
const full = boardPen(pen, parts.opening);
paintTable(full);
for (const room of PIECES) paintPiece(full, room, parts.opening);
parts.stars.draw(full, parts.opening.shut());
full.stage.useFrame(BOARD_FRAME);
for (const id of full.state.board.news) drawReveal(full, id);
drawKernel(full, parts.light.of(isComplete(parts.opening, full.state)) * chipInEnding(full.state));
drawLabels(full);
drawEndingLight(full);
full.stage.useFrame(BOARD_FRAME);
parts.hero.draw(full);
parts.ring.draw(full);
drawWaves(full);
}
function stepBoard({ calm, opening, light, hero, ring, stars }, seconds, state) {
opening.step(seconds, state);
stars.step(seconds, { state, shut: opening.shut() });
if (UNSEEN.has(state.mode)) {
hero.step(0, { state, calm });
return;
}
light.step(seconds, isComplete(opening, state));
hero.step(seconds, { state, calm });
ring.step(seconds, state);
}
function createBoard(calm) {
const parts = {
calm, opening: createOpening(calm), light: createChipLight(calm), hero: createBoardHero(calm), ring: createRing(),
stars: createStars(calm),
};
return {
step: (seconds, state) => stepBoard(parts, seconds, state),
draw: (pen) => drawBoard(parts, pen),
hold: parts.opening.hold,
unlock: parts.opening.unlock,
chime: parts.stars.chime,
cheer: parts.hero.cheer,
solvedIn: (state) => solvedIn(parts.opening, state),
lightOf: (id, state) => lightOf(parts.opening, id, state),
};
}
},
'src/view/scene/waves.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawWaves });
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { sectorColour } = $need('src/view/palette.js');
const { outline, paint } = $need('src/view/scene/pen.js');
const PIECES = [...ROOMS, KERNEL];
const FAR = 7.5;
const SECTOR = { seconds: 1.6, from: 1.2, to: -0.3, width: 0.34, alpha: 0.45, calmAlpha: 0.25 };
function glow({ ctx, stage }, room, { colour, alpha }) {
if (alpha <= 0) return;
stage.useFrame({ x: room.x, y: room.y, k: room.k });
ctx.globalCompositeOperation = 'lighter';
outline(ctx, room.shape);
paint(ctx, colour, alpha);
ctx.globalCompositeOperation = 'source-over';
}
const farness = (room) => Math.hypot(room.x, room.y) / FAR;
function sectorGlow({ calm }, room, done) {
if (calm) return Math.sin(done * Math.PI) * SECTOR.calmAlpha;
const front = SECTOR.from + (SECTOR.to - SECTOR.from) * done;
return Math.max(0, 1 - Math.abs(farness(room) - front) / SECTOR.width) * SECTOR.alpha;
}
function drawSectorWave(pen, { sector, elapsed }) {
const done = Math.min(1, elapsed / SECTOR.seconds);
const colour = sectorColour(sector);
for (const room of PIECES) {
if (room.sector === sector || room.kernel) glow(pen, room, { colour, alpha: sectorGlow(pen, room, done) });
}
}
function drawWaves(pen) {
const { wave } = pen.state.board;
if (wave) drawSectorWave(pen, wave);
}
},
'src/view/scene/board-stars.js': ($out, $need, $part, $here) => {
Object.assign($out, { createStars });
const { roomById } = $need('src/core/levels.js');
const { COLOURS } = $need('src/view/palette.js');
const { iconScale } = $need('src/view/scene/icons.js');
const { lightInEnding } = $need('src/view/scene/map-ending.js');
const { clamp, evenly, outline, paint, TURN } = $need('src/view/scene/pen.js');
const PARTS = ['plan', 'breach', 'lines'];
const DIM = '#5b7fae';
const ROW = { wide: 10, gap: 3, lift: 8 };
const LIGHT = { gap: 0.18, seconds: 0.26, swell: 0.5 };
const SHAPE = { corners: 10, notch: 0.48, wide: 1.902, drop: 0.095, up: -0.25, plate: 1 };
const STAR = Array.from({ length: SHAPE.corners }, (_, i) => {
const angle = (i / SHAPE.corners + SHAPE.up) * TURN;
const radius = i % 2 ? SHAPE.notch : 1;
return [Math.cos(angle) * radius, Math.sin(angle) * radius + SHAPE.drop];
});
const freshOf = ({ earned, stars }) => PARTS.filter((part) => stars[earned.id][part] && !earned.before[part]);
const sinceLit = ({ age, calm }, place) => (calm ? LIGHT.seconds : age - (place + 1) * LIGHT.gap);
function lookOf(memory, board, { id, part }) {
const { earned, stars } = board;
if (earned?.id !== id) return [stars[id][part], 1];
if (memory.age === null) return [earned.before[part], 1];
const place = freshOf(board).indexOf(part);
if (place < 0) return [stars[id][part], 1];
const since = sinceLit(memory, place);
return [since >= 0, 1 + Math.sin(clamp(since / LIGHT.seconds) * Math.PI) * LIGHT.swell];
}
function drawRow({ ctx, state }, memory, { id, alpha }) {
const { wide, gap } = ROW;
const step = wide + gap;
const half = (PARTS.length * step + gap) / 2;
ctx.globalAlpha = SHAPE.plate * alpha;
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(-half, -wide / 2 - gap, 2 * half, wide + 2 * gap);
PARTS.forEach((part, i) => {
const [lit, size] = lookOf(memory, state.board, { id, part });
const radius = (wide / SHAPE.wide) * size;
outline(ctx, STAR.map(([px, py]) => [(i - 1) * step + px * radius, py * radius]));
paint(ctx, lit ? COLOURS.amber : DIM, alpha);
});
}
const starsInEnding = (state, room) => clamp(lightInEnding(state, room) * 2 - 1);
function drawStars(pen, memory, shut) {
const { ctx, stage, state } = pen;
if (state.mode === 'room') return;
for (const id of state.board.solved) {
const room = roomById(id);
const { pixel, alpha: near } = iconScale(pen, room);
const alpha = near * starsInEnding(state, room);
if (id === shut || alpha <= 0) continue;
stage.useFrame(room);
evenly(pen, [0, 0], () => {
ctx.save();
ctx.scale(pixel, pixel);
ctx.translate(0, -ROW.lift);
drawRow(pen, memory, { id, alpha });
ctx.restore();
});
}
}
function stepStars(memory, seconds, { state: { board, mode }, shut }) {
const { earned } = board;
if (!earned) Object.assign(memory, { age: null, rung: 0 });
if (!earned || mode !== 'board' || earned.id === shut) return;
memory.age = memory.age === null ? 0 : memory.age + seconds;
while (memory.rung < freshOf(board).length && sinceLit(memory, memory.rung) >= 0) {
memory.ring?.(memory.rung);
memory.rung += 1;
}
}
function createStars(calm) {
const memory = { calm, age: null, rung: 0, ring: null };
return {
step: (seconds, now) => stepStars(memory, seconds, now),
draw: (pen, shut) => drawStars(pen, memory, shut),
chime: (ring) => { memory.ring = ring; },
};
}
},
'src/view/scene/board-ring.js': ($out, $need, $part, $here) => {
Object.assign($out, { createRing });
const { roomById } = $need('src/core/levels.js');
const { mix, smooth } = $need('src/view/cast/springs.js');
const { wordScale } = $need('src/view/layout.js');
const { COLOURS } = $need('src/view/palette.js');
const { circle, clamp, evenly, line } = $need('src/view/scene/pen.js');
const SELECT = { radius: 26, wide: 16, width: 3, under: 7, travel: 0.14 };
function pointOf(ring) {
const done = smooth(ring.age / SELECT.travel);
return [mix(ring.from[0], ring.to.x, done), mix(ring.from[1], ring.to.y, done)];
}
function stepRing(ring, seconds, selected) {
const room = roomById(selected) ?? null;
ring.age += seconds;
if (room === ring.to) return;
ring.fresh = !ring.to;
ring.from = ring.to && room ? pointOf(ring) : [room?.x, room?.y];
Object.assign(ring, { to: room, age: 0 });
}
function drawRing(pen, ring) {
const { ctx, stage, calm } = pen;
const pixel = wordScale(stage.size) / stage.camera.s;
const left = calm || !ring.fresh ? 0 : 1 - clamp(ring.age / SELECT.travel);
const at = calm ? [ring.to.x, ring.to.y] : pointOf(ring);
const alpha = 1 - left;
evenly(pen, at, () => {
circle(ctx, at, (SELECT.radius + SELECT.wide * left) * pixel);
line(ctx, { colour: COLOURS.bg, width: SELECT.under * pixel, alpha });
line(ctx, { colour: COLOURS.ink, width: SELECT.width * pixel, alpha });
});
}
function createRing() {
const ring = { to: null, from: [0, 0], age: 0, fresh: true };
return {
step: (seconds, state) => stepRing(ring, seconds, state.board.selected),
draw(pen) {
stepRing(ring, 0, pen.state.board.selected);
if (ring.to) drawRing(pen, ring);
},
};
}
},
'src/view/scene/board-pieces.js': ($out, $need, $part, $here) => {
Object.assign($out, { bornOf, useRoomFrame, paintSolved, paintDark, drawReveal });
const { sharedWall } = $need('src/core/board.js');
const { distance } = $need('src/core/geometry.js');
const { KERNEL, ROOMS, roomById } = $need('src/core/levels.js');
const { smooth } = $need('src/view/cast/springs.js');
const { circuitSeed } = $need('src/view/circuits.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { drawIcon, iconScale } = $need('src/view/scene/icons.js');
const { wideOf } = $need('src/view/stage.js');
const { TURN, clamp, evenly, line, outline, paint, segment } = $need('src/view/scene/pen.js');
const PIECES = [...ROOMS, KERNEL];
const ORIGIN = [0, 0];
const TONES = { closed: '#070d18', open: '#0a1626', wall: '#2a4568' };
const WALL = 0.14;
const SOLVED = { alpha: 0.24, glow: 0.62, flow: 4, gap: 0.5 };
const GLOW = { inset: 0.93, width: 0.5, soft: 1.7, softAlpha: 0.38, core: 0.16, low: 0.65, period: 1.8, tip: 0.2, tipWidth: 0.54 };
const BIRTH = { wait: 0.45, gap: 0.35, seconds: 0.6 };
const POP = { seconds: 0.28, past: 2.4 };
const REVEAL = { from: 0.12, seconds: 0.4, part: 0.8, hold: 0.6, fade: 1.6, width: 0.13 };
const KERNEL_OUTLINE = { wait: 0.3, seconds: 0.9 };
const REFUSED = { rate: 46, decay: 9, reach: 0.11, tilt: 0.55, mark: 0.6, width: 0.2, size: 11 };
const around = (shape) => shape.reduce((sum, corner, i) => sum + distance(corner, shape[(i + 1) % shape.length]), 0);
const RINGS = new Map(PIECES.map(({ id, shape }) => [id, shape.map((corner) => corner.map((at) => at * GLOW.inset))]));
const lengthOf = ({ stage }, shape) => around(shape.map(([left, top]) => [left * wideOf(stage.camera), top]));
const drawLines = (pen, looks) => evenly(pen, ORIGIN, () => looks.forEach((look) => line(pen.ctx, look)));
function birthOf({ state, calm }, room) {
const { news, arrived } = state.board;
const place = news.indexOf(room.id);
return place < 0 || calm ? null : arrived - BIRTH.wait - place * BIRTH.gap;
}
function bornOf(pen, room) {
if (room.kernel) {
if (pen.kernel.hidden) return 0;
return pen.calm ? 1 : clamp((pen.kernel.age - KERNEL_OUTLINE.wait) / KERNEL_OUTLINE.seconds);
}
const age = birthOf(pen, room);
return age === null ? 1 : clamp(age / BIRTH.seconds);
}
function popOf(pen, room) {
const age = birthOf(pen, room);
if (age === null) return 1;
const back = clamp((age - BIRTH.seconds) / POP.seconds) - 1;
return 1 + back * back * ((POP.past + 1) * back + POP.past);
}
const refusedAt = ({ refused }, room) => (refused?.room === room.id && refused.age <= REFUSED.mark ? refused : null);
function noOf(pen, room) {
const refused = refusedAt(pen, room);
if (pen.calm || !refused) return 0;
return Math.sin(refused.age * REFUSED.rate) * Math.exp(-refused.age * REFUSED.decay);
}
function useRoomFrame(pen, room) {
pen.stage.useFrame({ x: room.x + noOf(pen, room) * REFUSED.reach, y: room.y, k: room.k });
}
function paintSolved(pen, room, { part = 1, light = 1 }) {
const { here, arrived } = pen.state.board;
if (part <= 0) return;
if (!pen.stage.world) {
pen.view.floor(room.shape, {
colour: sectorColour(room.sector), seed: circuitSeed(`${room.id}0`),
alpha: SOLVED.alpha * part * light, glow: SOLVED.glow * part * light, flow: room.id === here && arrived < SOLVED.flow,
});
}
outline(pen.ctx, room.shape);
drawLines(pen, [{ colour: COLOURS.bg, width: SOLVED.gap, alpha: part }]);
}
function breathOf({ time }) {
if (!time) return 1;
return 1 - (1 - GLOW.low) * (1 - Math.sin((time / GLOW.period) * TURN)) / 2;
}
function paintOutline(pen, room, born) {
const { ctx } = pen;
const inner = RINGS.get(room.id);
const length = lengthOf(pen, inner);
const colour = sectorColour(room.sector);
const light = breathOf(pen);
outline(ctx, inner);
ctx.setLineDash([length * born, length]);
drawLines(pen, [
{ colour, width: GLOW.soft, alpha: GLOW.softAlpha * light }, { colour, width: GLOW.width, alpha: light },
{ colour: COLOURS.ink, width: GLOW.core, alpha: light },
]);
if (born < 1) {
ctx.setLineDash([0, length * Math.max(0, born - GLOW.tip), length * Math.min(born, GLOW.tip), length]);
drawLines(pen, [{ colour: COLOURS.ink, width: GLOW.tipWidth }]);
}
ctx.setLineDash([]);
}
function paintNo(pen, room, refused) {
const { ctx } = pen;
const fade = pen.calm ? 1 : 1 - refused.age / REFUSED.mark;
outline(ctx, room.shape);
drawLines(pen, [{ colour: COLOURS.red, width: REFUSED.width, alpha: fade }]);
const { pixel, alpha } = iconScale(pen, room);
evenly(pen, ORIGIN, () => {
ctx.save();
ctx.globalAlpha = alpha * clamp(fade * 2);
ctx.rotate(noOf(pen, room) * REFUSED.tilt);
pen.view.padlock([0, 0], { size: REFUSED.size * pixel, colour: COLOURS.red });
ctx.restore();
});
}
function paintGround(pen, room, born) {
const { ctx } = pen;
outline(ctx, room.shape);
if (!pen.stage.world) {
paint(ctx, TONES.closed);
if (born > 0) paint(ctx, TONES.open, born);
}
drawLines(pen, [{ colour: TONES.wall, width: WALL }]);
}
function paintDot(pen, room, born) {
const refused = refusedAt(pen, room);
const back = refused ? refused.age / REFUSED.mark : 1;
drawIcon(pen, room, { kind: 'dot', shown: (1 - born) * back });
}
function paintIcons(pen, room, { born, pending }) {
if (born < 1) paintDot(pen, room, born);
else drawIcon(pen, room, { kind: pending ? 'padlock' : 'ghost', grow: popOf(pen, room) });
}
function paintDark(pen, room, status) {
const { born, shut } = status;
paintGround(pen, room, born);
if (born > 0) paintOutline(pen, room, born);
if (!room.kernel && !shut) paintIcons(pen, room, status);
const refused = refusedAt(pen, room);
if (refused) paintNo(pen, room, refused);
}
function doorOf(board, id) {
const room = roomById(id);
const walls = room.from.filter((from) => board.solved.includes(from))
.map((from) => sharedWall(room.index, roomById(from).index));
return walls.find(Boolean) ?? null;
}
function drawReveal(pen, id) {
const { ctx, calm, state: { board } } = pen;
const wall = doorOf(board, id);
const since = board.arrived - REVEAL.from;
if (calm || !wall || since <= 0) return;
const grown = smooth(since / REVEAL.seconds) * REVEAL.part;
const alpha = 1 - clamp((since - REVEAL.hold) * REVEAL.fade);
if (alpha <= 0) return;
const middle = [(wall[0][0] + wall[1][0]) / 2, (wall[0][1] + wall[1][1]) / 2];
const towards = (corner) => [middle[0] + (corner[0] - middle[0]) * grown, middle[1] + (corner[1] - middle[1]) * grown];
segment(ctx, towards(wall[0]), towards(wall[1]));
drawLines(pen, [{ colour: COLOURS.ink, width: REVEAL.width, alpha }]);
}
},
'src/view/circuits.js': ($out, $need, $part, $here) => {
Object.assign($out, { circuitOf, circuitSeed });
const { centerOf, distance, sideOf } = $need('src/core/geometry.js');
const { seeded } = $need('src/core/random.js');
const GRID = { step: 0.5, tries: 420, reach: 9, margin: 0.7, row: 1000 };
const TRACE = { least: 3, range: 8, turnChance: 0.34, leftChance: 0.5, left: 1, right: 7, ways: 8, straight: 4 };
const PAD = { lone: 0.12, end: 0.2 };
const SEED = { start: 7, factor: 31 };
const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];
function wallsOf(shape) {
const center = centerOf(shape);
return shape.map((from, i) => {
const line = { from, to: shape[(i + 1) % shape.length] };
return { line, inward: Math.sign(sideOf(line, center)), length: distance(line.from, line.to) };
});
}
function createGrid(shape, seed) {
const walls = wallsOf(shape);
const used = new Set();
const keyOf = (i, j) => i * GRID.row + j;
const depth = GRID.step * GRID.margin;
const isInside = (point) => !walls.some((wall) => (sideOf(wall.line, point) * wall.inward) / wall.length < depth);
const isUsed = (i, j) => used.has(keyOf(i, j));
return {
random: seeded(seed),
isUsed,
isFree: (i, j) => !isUsed(i, j) && isInside([i * GRID.step, j * GRID.step]),
use: (i, j) => used.add(keyOf(i, j)),
};
}
function stepFrom(grid, [i, j], way) {
const [toI, toJ] = [i + DX[way], j + DY[way]];
if (!grid.isFree(toI, toJ)) return null;
if (way % 2 && grid.isUsed(toI, j) && grid.isUsed(i, toJ)) return null;
return [toI, toJ];
}
function growTrace(grid, start) {
const { random } = grid;
let way = Math.floor(random() * TRACE.straight) * 2;
const cells = [start];
const length = TRACE.least + Math.floor(random() * TRACE.range);
grid.use(...start);
for (let made = 0; made < length; made++) {
if (random() < TRACE.turnChance) way = (way + (random() < TRACE.leftChance ? TRACE.left : TRACE.right)) % TRACE.ways;
const next = stepFrom(grid, cells.at(-1), way);
if (!next) break;
grid.use(...next);
cells.push(next);
}
return cells;
}
function addTrace({ lines, pads }, cells) {
const points = cells.map(([i, j]) => [i * GRID.step, j * GRID.step]);
const addPad = (point, size) => pads.push({ x: point[0], y: point[1], r: GRID.step * size });
if (points.length <= 2) {
addPad(points[0], PAD.lone);
return;
}
lines.push(points);
addPad(points[0], PAD.end);
addPad(points.at(-1), PAD.end);
}
function circuitOf(shape, seed) {
const grid = createGrid(shape, seed);
const far = Math.ceil(GRID.reach / GRID.step);
const circuit = { lines: [], pads: [] };
for (let k = 0; k < GRID.tries; k++) {
const i = Math.floor((grid.random() * 2 - 1) * far);
const j = Math.floor((grid.random() * 2 - 1) * far);
if (grid.isFree(i, j)) addTrace(circuit, growTrace(grid, [i, j]));
}
return circuit;
}
function circuitSeed(text) {
return [...text].reduce((seed, letter) => (seed * SEED.factor + letter.charCodeAt(0)) | 0, SEED.start);
}
},
'src/view/scene/board-labels.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawLabels });
const { KERNEL, ROOMS, roomById } = $need('src/core/levels.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { iconScale } = $need('src/view/scene/icons.js');
const { evenly, write } = $need('src/view/scene/pen.js');
const LETTERS = { size: 18, alpha: 0.9 };
const BELOW = { boss: 18, closed: 15, stars: -28 };
const CHIP = { ring: 1.45, below: 8 };
const CLOSED = 2;
function drawLabel(pen, room, { text, colour, units = 0, pixels }) {
const { ctx, stage } = pen;
const { pixel, alpha } = iconScale(pen, room);
if (alpha <= 0) return;
stage.useFrame({ x: room.x, y: room.y, k: room.k });
evenly(pen, [0, 0], () => {
ctx.save();
ctx.globalAlpha = LETTERS.alpha * alpha;
ctx.translate(0, units);
ctx.scale(pixel, pixel);
write(ctx, text, { at: [0, pixels], size: LETTERS.size, colour, align: 'center' });
ctx.restore();
});
}
const isShut = ({ open, solved }) => ({ id }) => !open.includes(id) && !solved.includes(id);
function nearestShut(board) {
const here = roomById(board.here);
const farness = ({ x, y }) => Math.hypot(x - here.x, y - here.y);
return ROOMS.filter((room) => !room.boss && isShut(board)(room)).toSorted((one, other) => farness(one) - farness(other)).slice(0, CLOSED);
}
function drawLabels(pen) {
const { board, labels, mode } = pen.state;
if (!labels || mode === 'room') return;
for (const room of ROOMS.filter(({ boss }) => boss).filter(isShut(board))) {
drawLabel(pen, room, { text: labels.boss, colour: sectorColour(room.sector), pixels: BELOW.boss });
}
for (const room of nearestShut(board)) drawLabel(pen, room, { text: labels.closed, colour: COLOURS.pale, pixels: BELOW.closed });
for (const id of pen.solved) drawLabel(pen, roomById(id), { text: labels.stars, colour: COLOURS.ink, pixels: BELOW.stars });
drawLabel(pen, KERNEL, { text: labels.kernel, colour: COLOURS.pale, units: CHIP.ring / KERNEL.k, pixels: CHIP.below });
}
},
'src/view/scene/board-kernel.js': ($out, $need, $part, $here) => {
Object.assign($out, { createChipLight, drawKernel });
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { drawChip } = $need('src/view/cast/chip.js');
const { hold, smooth } = $need('src/view/cast/springs.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { bornOf } = $need('src/view/scene/board-pieces.js');
const { drawIcon } = $need('src/view/scene/icons.js');
const { TURN, circle, evenly, paint } = $need('src/view/scene/pen.js');
const LAMPS = { ring: 1.42, lit: 0.1, dark: 0.06, halo: 0.2, haloAlpha: 0.25, grow: 0.3, top: -Math.PI / 2 };
const CHIP_SCALE = 0.98;
const OPENING = { wait: 0.12, seconds: 0.25 };
const PLACES = ROOMS.map((_, place) => {
const angle = LAMPS.top + (place / ROOMS.length) * TURN;
return [KERNEL.x + Math.cos(angle) * LAMPS.ring, KERNEL.y + Math.sin(angle) * LAMPS.ring];
});
function drawLamp({ ctx }, place, { colour, fresh }) {
const at = PLACES[place];
if (colour) {
circle(ctx, at, LAMPS.halo + (fresh?.place === place ? LAMPS.grow * (1 - fresh.done) : 0));
paint(ctx, colour, LAMPS.haloAlpha);
}
circle(ctx, at, colour ? LAMPS.lit : LAMPS.dark);
paint(ctx, colour ?? COLOURS.edge);
}
function createChipLight(calm) {
let since = null;
const look = (complete) => {
since ??= complete ? Infinity : 0;
if (!complete) since = 0;
};
return {
step(seconds, complete) {
look(complete);
if (complete) since += seconds;
},
of(complete) {
look(complete);
if (!complete) return 0;
return calm ? 1 : smooth(hold((since - OPENING.wait) / OPENING.seconds, 0, 1));
},
};
}
function drawKernel(pen, light) {
evenly(pen, [KERNEL.x, KERNEL.y], () => drawMiddle(pen, light));
if (pen.state.board.pending.includes(KERNEL.id)) drawIcon(pen, KERNEL, { kind: 'padlock' });
}
function drawMiddle(pen, light) {
const lit = ROOMS.map((room) => (pen.solved.includes(room.id) ? sectorColour(room.sector) : null));
const place = ROOMS.findIndex((room) => room.id === pen.fresh?.id);
const fresh = place < 0 ? null : { place, done: pen.fresh.done };
lit.forEach((colour, lamp) => drawLamp(pen, lamp, { colour, fresh }));
const open = bornOf(pen, KERNEL) > 0 ? light : 0;
drawChip(pen.ctx, { at: [KERNEL.x, KERNEL.y], scale: CHIP_SCALE, lit, open, time: pen.time, fresh });
}
},
'src/view/cast/chip.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawChip });
const { COLOURS } = $need('src/view/palette.js');
const { TURN, addLine, line, paint, traceShape } = $need('src/view/room/trace.js');
const { hold } = $need('src/view/cast/springs.js');
const NIGHT = '#05070d';
const BODY = { half: 0.62, cut: 0.13, rim: 0.055, casing: 0.14 };
const DIE = { half: 0.37, cut: 0.07, rim: 0.03 };
const CORE = { half: 0.17, cut: 0.07, beat: 0.28, halo: 1.5, haloAlpha: 0.22, light: 0.5, pop: 0.22 };
const PINS = { side: 6, pitch: 0.165, reach: 0.87, width: 0.072, fresh: 0.11 };
const WIRE = { from: 0.93, to: 1.22, width: 0.025, alpha: 0.35 };
const TRACE = { start: 0.17, bend: 0.27, end: 0.37, aside: 0.12, width: 0.032, rest: 0.25 };
const STATUS = { x: -0.49, y: -0.49, radius: 0.05, period: 2.4, on: 0.7, dark: 0.25 };
const HEART = { period: 1.15, second: 0.22, weaker: 0.6, width: 0.14 };
const RUN = { rate: 0.55, tail: 5 };
const SQUARE = { sides: 4 };
const SIDES = Array.from({ length: SQUARE.sides }, (_, side) => side);
const COUNT = PINS.side * SIDES.length;
function pinAt(place) {
const slot = (place + PINS.side / 2) % COUNT;
const side = Math.floor(slot / PINS.side);
const along = ((slot % PINS.side) - (PINS.side - 1) / 2) * PINS.pitch;
const turn = (side * TURN) / SIDES.length;
const out = [Math.sin(turn), -Math.cos(turn)];
const point = (far) => [out[0] * far - out[1] * along, out[1] * far + out[0] * along];
return { root: point(BODY.half), tip: point(PINS.reach), from: point(WIRE.from), to: point(WIRE.to) };
}
const PIN_PLACES = Array.from({ length: COUNT }, (_, place) => pinAt(place));
function cutSquare(half, cut) {
const inner = half - cut;
return [
[-inner, -half], [inner, -half], [half, -inner], [half, inner],
[inner, half], [-inner, half], [-half, inner], [-half, -inner],
];
}
const SHAPE = { body: cutSquare(BODY.half, BODY.cut), die: cutSquare(DIE.half, DIE.cut) };
function drawDarkPins(ctx, { lit, open }) {
ctx.beginPath();
PIN_PLACES.forEach(({ root, tip }, place) => {
if (!lit[place]) addLine(ctx, root, tip);
});
line(ctx, { colour: open > 0 ? COLOURS.dim : COLOURS.edge, width: PINS.width });
}
function runAt(place, time) {
const head = (time * RUN.rate * COUNT) % COUNT;
return hold(1 - ((head - place + COUNT) % COUNT) / RUN.tail, 0, 1);
}
function drawLitPin(ctx, place, { lit, open, time, fresh }) {
const { root, tip, from, to } = PIN_PLACES[place];
const isFresh = fresh?.place === place;
const width = PINS.width + (isFresh ? PINS.fresh * (1 - fresh.done) : 0);
ctx.beginPath();
addLine(ctx, root, tip);
line(ctx, { colour: lit[place], width });
const run = open && time ? runAt(place, time) : 0;
if (run > 0) line(ctx, { colour: COLOURS.ink, width, alpha: run * open });
ctx.beginPath();
addLine(ctx, from, to);
line(ctx, { colour: lit[place], width: WIRE.width, alpha: WIRE.alpha });
}
function drawPins(ctx, look) {
drawDarkPins(ctx, look);
look.lit.forEach((colour, place) => {
if (colour) drawLitPin(ctx, place, look);
});
}
function drawBody(ctx, { open }) {
traceShape(ctx, SHAPE.body);
line(ctx, { colour: COLOURS.bg, width: BODY.casing });
paint(ctx, NIGHT);
line(ctx, { colour: COLOURS.dim, width: BODY.rim });
if (open > 0) line(ctx, { colour: COLOURS.ink, width: BODY.rim, alpha: open });
}
function traceWires(ctx) {
const { start, bend, end, aside } = TRACE;
ctx.beginPath();
for (const side of SIDES) {
const turn = (side * TURN) / SIDES.length;
const [out, along] = [[Math.sin(turn), -Math.cos(turn)], [Math.cos(turn), Math.sin(turn)]];
ctx.moveTo(out[0] * start, out[1] * start);
ctx.lineTo(out[0] * bend, out[1] * bend);
ctx.lineTo(out[0] * end + along[0] * aside, out[1] * end + along[1] * aside);
}
}
function drawDie(ctx, { open, filled }) {
traceShape(ctx, SHAPE.die);
line(ctx, { colour: COLOURS.edge, width: DIE.rim });
traceWires(ctx);
line(ctx, { colour: COLOURS.edge, width: TRACE.width });
line(ctx, { colour: COLOURS.teal, width: TRACE.width, alpha: filled * TRACE.rest * (1 - open) });
if (open > 0) line(ctx, { colour: COLOURS.ink, width: TRACE.width, alpha: open });
}
const bump = (phase, middle) => Math.max(0, 1 - Math.abs(phase - middle) / HEART.width) ** 2;
function beatOf(time) {
const phase = (time % HEART.period) / HEART.period;
return bump(phase, HEART.width) + bump(phase, HEART.width + HEART.second) * HEART.weaker;
}
function traceCore(ctx, half) {
traceShape(ctx, cutSquare(half, CORE.cut * (half / CORE.half)));
}
function drawCore(ctx, { open, filled, time }) {
const beat = open > 0 && time ? beatOf(time) * open : 0;
const half = CORE.half * (1 + CORE.beat * beat + CORE.pop * Math.sin(Math.PI * open));
traceCore(ctx, half * CORE.halo);
paint(ctx, COLOURS.teal, CORE.haloAlpha * (1 + beat) * open);
traceCore(ctx, half);
paint(ctx, NIGHT);
paint(ctx, COLOURS.teal, filled * CORE.light * (1 - open));
paint(ctx, COLOURS.ink, open);
line(ctx, { colour: COLOURS.dim, width: DIE.rim });
if (open > 0) line(ctx, { colour: COLOURS.teal, width: DIE.rim, alpha: open });
}
function drawStatus(ctx, { open, time }) {
const lights = !time || time % STATUS.period < STATUS.on;
ctx.beginPath();
ctx.arc(STATUS.x, STATUS.y, STATUS.radius, 0, TURN);
paint(ctx, COLOURS.red, lights ? 1 - open : STATUS.dark * (1 - open));
paint(ctx, COLOURS.teal, open);
}
function drawChip(ctx, look) {
const { at, scale, lit } = look;
const full = { ...look, open: Number(look.open), filled: lit.filter(Boolean).length / COUNT };
ctx.save();
ctx.translate(at[0], at[1]);
ctx.scale(scale, scale);
ctx.lineCap = 'butt';
ctx.lineJoin = 'round';
drawPins(ctx, full);
drawBody(ctx, full);
drawDie(ctx, full);
drawCore(ctx, full);
drawStatus(ctx, full);
ctx.restore();
}
},
'src/view/room/power-views.js': ($out, $need, $part, $here) => {
Object.assign($out, { powerCardOf });
const { createViews } = $need('src/view/room/views.js');
const views = createViews('aim', 'hear');
const usePowerViews = views.use;
const powerViewOf = ({ name }) => views.of(name);
const card = { make: () => null };
const usePowerCard = (make) => { card.make = make; };
function powerCardOf(kit) {
let made = null;
return () => (made ??= card.make(kit));
}
Object.assign($out, { usePowerViews, powerViewOf, usePowerCard });
},
'src/view/room/views.js': ($out, $need, $part, $here) => {
Object.assign($out, { createViews });
const nothing = () => {};
function createViews(...hooks) {
const plain = Object.fromEntries(hooks.map((hook) => [hook, nothing]));
const known = {};
return {
use(table) {
for (const [name, view] of Object.entries(table)) known[name] = { ...plain, ...view };
},
of: (name) => known[name] ?? plain,
};
}
},
'src/view/room-view.js': ($out, $need, $part, $here) => {
Object.assign($out, { createRoomView });
const { foeIsOpen, pressureOf } = $need('src/core/room.js');
const { createActors } = $need('src/view/cast/actors.js');
const { aimOf } = $need('src/view/room/aim.js');
const { createFloors } = $need('src/view/room/floor.js');
const { hearRoomEvent } = $need('src/view/room/hear.js');
const { drawLayer, drawStage } = $need('src/view/room/layer.js');
const { createMarks } = $need('src/view/room/marks.js');
const { drawPadlock } = $need('src/view/room/padlock.js');
const { createPulse } = $need('src/view/room/pulse.js');
const { createSqueeze } = $need('src/view/room/squeeze.js');
const { twistViewOf } = $need('src/view/room/twist-views.js');
const START_LEAD = 0.34;
const CLOSE_TIMES = 3;
function liveLayerOf(state) {
return state.mode === 'room' && state.run ? state.run.layers.at(-1) : null;
}
function topPressure(room) {
if (room.over) return 0;
const open = room.foes.filter((foe) => foeIsOpen(room, foe));
return Math.max(0, ...open.map((foe) => pressureOf(room, foe)));
}
const leftLayers = ({ run }, live) => (run ? run.layers.filter((layer) => layer !== live && layer.room.over) : []);
function stepView({ floors, marks, squeeze, pulse }, seconds, state) {
const layer = liveLayerOf(state);
floors.step(seconds);
for (const { room } of leftLayers(state, layer)) marks.rest(room, seconds);
pulse(seconds, layer ? topPressure(layer.room) : 0);
if (!layer) return;
marks.step(layer.room, seconds);
squeeze.step(layer.room, seconds);
twistViewOf(layer.room).step(layer.room, seconds);
}
function castLayers({ mode, run }) {
if (!run) return [];
const count = mode === 'flight' ? 2 : 1;
return run.layers.slice(-count);
}
function isFarOff({ flight, run }, layer) {
const flysIn = flight && (flight.kind === 'dive' || flight.kind === 'deeper');
return Boolean(flysIn) && layer === run.layers.at(-1) && flight.seconds - flight.elapsed > START_LEAD;
}
function animate({ kit, actors }, seconds, state) {
for (const layer of castLayers(state)) {
const aim = aimOf(layer.room, { live: layer === liveLayerOf(state), aim: state.aim });
const hole = layer.last ? null : layer.hole;
const scarf = { won: state.run.won, worn: layer.room.spec.power, ready: layer.room.charge > 0 };
actors.step(layer.room, seconds, { calm: kit.calm, waits: isFarOff(state, layer), aim, hole, scarf });
}
}
function createRoomView(kit) {
const floors = createFloors(kit);
const parts = {
kit, floors, marks: createMarks(), squeeze: createSqueeze(kit.calm), pulse: createPulse(kit.sound), actors: createActors(),
close: { left: CLOSE_TIMES },
};
return {
hear: (event, state) => hearRoomEvent(parts, event, state),
step: (seconds, state) => stepView(parts, seconds, state),
animate: (seconds, state) => animate(parts, seconds, state),
bodiesOf: parts.actors.bodiesOf,
timeOf: parts.marks.timeOf,
draw: (layer, look) => drawLayer(parts, layer, look),
stage: (layer, look) => drawStage(parts, layer, look),
floor: (shape, look) => floors.paint(shape, { ...look, wires: floors.wiresOf(shape, look.seed) }),
padlock: (at, look) => drawPadlock(kit.stage.ctx, at, look),
};
}
},
'src/view/room/twist-views.js': ($out, $need, $part, $here) => {
const { createViews } = $need('src/view/room/views.js');
const views = createViews('step', 'floor', 'aim', 'over', 'hear');
const useTwistViews = views.use;
const twistViewOf = ({ spec }) => views.of(spec.twist);
Object.assign($out, { useTwistViews, twistViewOf });
},
'src/view/room/squeeze.js': ($out, $need, $part, $here) => {
Object.assign($out, { createSqueeze });
const { foeIsOpen, sizeOf } = $need('src/core/room.js');
const { COLOURS } = $need('src/view/palette.js');
const { bubbleOf, traceBubble } = $need('src/view/room/bubble.js');
const { RING_RADIUS } = $need('src/view/room/gauge.js');
const { fill, stroke, traceShape } = $need('src/view/room/trace.js');
const GLOW = { seconds: 0.35, width: 0.2, alpha: 0.7 };
const BLINK = { seconds: 0.5, alpha: 0.42 };
const LIFE = Math.max(GLOW.seconds, BLINK.seconds);
function drawGlow(ctx, foe, age) {
ctx.globalAlpha = GLOW.alpha * (1 - age / GLOW.seconds);
traceBubble(ctx, bubbleOf(foe, RING_RADIUS * sizeOf(foe)));
stroke(ctx, COLOURS.ink, GLOW.width);
}
function drawBlink(ctx, shape, age) {
const left = 1 - age / BLINK.seconds;
if (left <= 0) return;
traceShape(ctx, shape);
fill(ctx, COLOURS.dim, BLINK.alpha * left);
}
function drawRun(ctx, room, { pocket, age, between }) {
if (!room.pockets.includes(pocket)) return;
if (between) drawBlink(ctx, pocket.shape, age);
if (age >= GLOW.seconds) return;
for (const foe of room.foes) if (foe.pocket === pocket && foeIsOpen(room, foe)) drawGlow(ctx, foe, age);
}
function createSqueeze(calm) {
const byRoom = new WeakMap();
const runsOf = (room) => byRoom.get(room) ?? [];
return {
hear(room, { parts, smaller, answered }) {
if (calm) return;
const between = !parts.length && !answered && smaller.length > 1;
byRoom.set(room, [...runsOf(room), ...smaller.map((pocket) => ({ pocket, between, age: 0 }))]);
},
step(room, seconds) {
const runs = runsOf(room);
for (const run of runs) run.age += seconds;
if (runs.some((run) => run.age >= LIFE)) byRoom.set(room, runs.filter((run) => run.age < LIFE));
},
draw(ctx, room) {
for (const run of runsOf(room)) drawRun(ctx, room, run);
ctx.globalAlpha = 1;
},
};
}
},
'src/view/room/gauge.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawGauge });
const { pressureOf, sizeOf } = $need('src/core/room.js');
const { COLOURS } = $need('src/view/palette.js');
const { bubbleOf, traceBubble } = $need('src/view/room/bubble.js');
const { stroke } = $need('src/view/room/trace.js');
const RING_RADIUS = 0.74;
const TRACK = { width: 0.08, colour: 'rgba(232,255,248,.34)' };
const BAR = { width: 0.17, open: 0.82 };
const TIP = { width: 0.22, turn: 0.022 };
const WILL = { width: 0.16, alpha: 0.55, fullAlpha: 0.75, swing: 0.25, rate: 18 };
const willBurst = (preview, foe) => Boolean(preview && !preview.hits.length && preview.bursts.includes(foe));
const turnOf = (pressure, bursts) => (bursts ? 1 : Math.min(1, pressure) * BAR.open);
function willOf(preview, foe) {
if (!preview || preview.hits.length) return 0;
return turnOf(preview.pressure.get(foe), willBurst(preview, foe));
}
function barTurn({ marks }, room, foe) {
const shown = marks.barOf(foe);
return turnOf(shown, shown >= 1 && pressureOf(room, foe) >= 1);
}
function drawWill({ ctx, time }, bubble, { now, will }) {
const alpha = ctx.globalAlpha;
ctx.globalAlpha = alpha * (will >= 1 ? WILL.fullAlpha + WILL.swing * Math.sin(time * WILL.rate) : WILL.alpha);
traceBubble(ctx, bubble, { from: now, to: will });
stroke(ctx, COLOURS.ink, WILL.width);
ctx.globalAlpha = alpha;
}
function drawBar(ctx, bubble, { now, colour }) {
traceBubble(ctx, bubble, { to: now });
stroke(ctx, colour, BAR.width);
if (now >= 1) return;
traceBubble(ctx, bubble, { from: Math.max(0, now - TIP.turn), to: now });
stroke(ctx, COLOURS.ink, TIP.width);
}
function drawGauge(pen, { room, preview }, { foe, colour }) {
const { ctx } = pen;
const bubble = bubbleOf(foe, RING_RADIUS * sizeOf(foe));
const [now, will] = [barTurn(pen, room, foe), willOf(preview, foe)];
traceBubble(ctx, bubble);
stroke(ctx, TRACK.colour, TRACK.width);
if (will > now) drawWill(pen, bubble, { now, will });
if (now > 0) drawBar(ctx, bubble, { now, colour });
}
Object.assign($out, { RING_RADIUS, willBurst });
},
'src/view/room/bubble.js': ($out, $need, $part, $here) => {
Object.assign($out, { reachOf, pointOf, traceBubble });
const { nearWalls } = $need('src/view/cast/foe/press.js');
const { mix } = $need('src/view/cast/springs.js');
const { TURN } = $need('src/view/room/trace.js');
const SOFT = { near: 1.6, firm: 8 };
const STEPS = 48;
const TOP = -TURN / 2 / 2;
const bubbleOf = (foe, radius) => ({ at: [foe.x, foe.y], radius, walls: nearWalls(foe, radius * SOFT.near) });
function reachOf({ radius, walls }, [dx, dy]) {
let press = 1;
for (const { normal, free } of walls) {
const toward = -dx * normal[0] - dy * normal[1];
if (toward > 0) press += ((toward * radius) / free) ** SOFT.firm;
}
return radius * press ** (-1 / SOFT.firm);
}
function pointOf(bubble, turn) {
const angle = TOP + turn * TURN;
const way = [Math.cos(angle), Math.sin(angle)];
const far = reachOf(bubble, way);
return [bubble.at[0] + way[0] * far, bubble.at[1] + way[1] * far];
}
function traceBubble(ctx, bubble, { from = 0, to = 1 } = {}) {
const { at, radius, walls } = bubble;
ctx.beginPath();
if (!walls.length) {
ctx.arc(at[0], at[1], radius, TOP + from * TURN, TOP + to * TURN);
return;
}
const steps = Math.max(1, Math.ceil((to - from) * STEPS));
for (let i = 0; i <= steps; i++) {
const [left, top] = pointOf(bubble, mix(from, to, i / steps));
if (i) ctx.lineTo(left, top);
else ctx.moveTo(left, top);
}
if (to - from >= 1) ctx.closePath();
}
Object.assign($out, { bubbleOf });
},
'src/view/room/pulse.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPulse });
const PULSE = { frequency: 110, from: 0.5, slowest: 0.9, fastest: 0.25 };
const BEAT = { to: 70, seconds: 0.16, type: 'square', lowpass: 700, kind: 'pulse' };
const VOLUME = { least: 0.06, gain: 0.1 };
function createPulse(sound) {
let wait = 0;
return (seconds, pressure) => {
if (pressure < PULSE.from) {
wait = 0;
return;
}
wait -= seconds;
if (wait > 0) return;
const rise = Math.min(1, (pressure - PULSE.from) / (1 - PULSE.from));
wait = PULSE.slowest + (PULSE.fastest - PULSE.slowest) * rise;
sound.tone(PULSE.frequency, { ...BEAT, volume: VOLUME.least + VOLUME.gain * rise });
};
}
},
'src/view/room/padlock.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawPadlock, drawRisingLock });
const { COLOURS } = $need('src/view/palette.js');
const { hold, smooth } = $need('src/view/cast/springs.js');
const { TURN, fill, stroke } = $need('src/view/room/trace.js');
const SHACKLE = { top: -0.42, radius: 0.52, foot: -0.05, width: 0.3 };
const BODY = { left: -0.86, top: -0.12, width: 1.72, height: 1.3, corner: 0.18 };
const KEYHOLE = { top: 0.42, radius: 0.2, slot: 0.16, depth: 0.4 };
const OPEN = { part: 0.3, lift: 0.26, angle: 0.75, past: 2.6 };
const RISE = { from: 0.25, seconds: 0.32, ease: 3, lift: 0.1, climb: 0.3, size: 1, hop: 0.35 };
const FALL = { from: 0.57, seconds: 0.14 };
const BOUNCE = { from: 0.71, seconds: 0.2, high: 0.12, squash: 0.22 };
const GLOW = { from: 0.75, seconds: 0.3, rate: 3.2, halo: 0.4, haloAlpha: 0.3, breath: 0.6 };
const SPOT = { alpha: 0.5, drop: 0.5, wide: 1.5, flat: 0.5 };
function overshoot(done) {
const back = done - 1;
return 1 + back * back * ((OPEN.past + 1) * back + OPEN.past);
}
function traceShackle(ctx, lift) {
ctx.beginPath();
ctx.arc(0, SHACKLE.top, SHACKLE.radius, Math.PI, 0);
ctx.lineTo(SHACKLE.radius, SHACKLE.foot + lift);
ctx.moveTo(-SHACKLE.radius, SHACKLE.top);
ctx.lineTo(-SHACKLE.radius, SHACKLE.foot);
}
function swingShackle(ctx, open) {
const lift = OPEN.lift * smooth(open / OPEN.part);
const turned = hold((open - OPEN.part) / (1 - OPEN.part), 0, 1);
ctx.translate(SHACKLE.radius, BODY.top);
ctx.rotate(OPEN.angle * overshoot(turned));
ctx.translate(-SHACKLE.radius, -BODY.top);
ctx.translate(0, -lift);
return lift;
}
function drawShackle(ctx, { colour, open }) {
ctx.save();
const lift = open > 0 ? swingShackle(ctx, open) : 0;
traceShackle(ctx, lift);
stroke(ctx, colour, SHACKLE.width);
ctx.restore();
}
function traceKeyhole(ctx) {
ctx.beginPath();
ctx.arc(0, KEYHOLE.top, KEYHOLE.radius, 0, TURN);
ctx.fill();
ctx.fillRect(-KEYHOLE.slot / 2, KEYHOLE.top, KEYHOLE.slot, KEYHOLE.depth);
}
function drawPadlock(ctx, at, { size, colour, open = 0 }) {
ctx.save();
ctx.translate(at[0], at[1]);
ctx.scale(size, size);
drawShackle(ctx, { colour, open });
ctx.beginPath();
ctx.roundRect(BODY.left, BODY.top, BODY.width, BODY.height, BODY.corner);
ctx.fillStyle = colour;
ctx.fill();
ctx.fillStyle = COLOURS.bg;
traceKeyhole(ctx);
ctx.restore();
}
const partOf = (since, { from, seconds }) => hold((since - from) / seconds, 0, 1);
function riseOf(since) {
const shown = partOf(since, RISE);
const risen = 1 - (1 - shown) ** RISE.ease;
const fallen = partOf(since, FALL) ** 2;
const bounce = Math.sin(partOf(since, BOUNCE) * Math.PI);
const high = RISE.climb * risen + RISE.hop * (risen - fallen) + BOUNCE.high * bounce;
const landing = partOf(since, { from: BOUNCE.from, seconds: BOUNCE.seconds / 2 });
return { shown, high, size: RISE.size * risen, squash: BOUNCE.squash * Math.sin(landing * Math.PI) };
}
function drawSpot({ ctx, colour }, hole, { size, shown }) {
ctx.beginPath();
ctx.ellipse(hole[0], hole[1] + SPOT.drop, SPOT.wide * size, SPOT.flat * size, 0, 0, TURN);
fill(ctx, colour, SPOT.alpha * shown);
ctx.globalAlpha = 1;
}
function glowKeyhole(ctx, at, { lit, breath }) {
ctx.save();
ctx.translate(at[0], at[1]);
ctx.beginPath();
ctx.arc(0, KEYHOLE.top, GLOW.halo * breath, 0, TURN);
fill(ctx, COLOURS.ink, GLOW.haloAlpha * lit);
ctx.fillStyle = COLOURS.ink;
ctx.globalAlpha = lit;
traceKeyhole(ctx);
ctx.restore();
}
function glowOf(since, calm) {
if (calm) return { lit: 1, breath: 1 };
const breath = 1 - GLOW.breath * (1 - Math.cos((since - GLOW.from) * GLOW.rate)) / 2;
return { lit: partOf(since, GLOW), breath };
}
function drawRisingLock({ ctx, colour, calm }, layer) {
const { hole, since } = layer;
if (!hole || since <= RISE.from) return;
const rise = riseOf(calm ? Infinity : since);
drawSpot({ ctx, colour }, hole, rise);
const rest = [hole[0], hole[1] - RISE.lift - rise.high];
ctx.save();
ctx.translate(rest[0], rest[1]);
ctx.scale(1 + rise.squash, 1 - rise.squash);
drawPadlock(ctx, [0, 0], { size: rise.size, colour });
if (calm || since > GLOW.from) glowKeyhole(ctx, [0, 0], glowOf(since, calm));
ctx.restore();
}
},
'src/view/room/marks.js': ($out, $need, $part, $here) => {
Object.assign($out, { createMarks });
const { pressureOf } = $need('src/core/room.js');
const { COLOURS } = $need('src/view/palette.js');
const { drawBlade } = $need('src/view/room/blade.js');
const { widestLine } = $need('src/view/room/slim.js');
const BAR_RATE = 12;
const THROB = { rate: 6, rise: 10 };
function stepMarks(marks, seconds) {
for (const beam of marks.beams) beam.left -= seconds;
marks.beams = marks.beams.filter((beam) => beam.left > 0);
}
function stepBars(bars, room, seconds) {
for (const foe of room.foes) {
const pressure = pressureOf(room, foe);
const bar = bars.get(foe) ?? { shown: pressure, phase: 0 };
bar.shown += (pressure - bar.shown) * Math.min(1, seconds * BAR_RATE);
bar.phase += seconds * (THROB.rate + bar.shown * THROB.rise);
bars.set(foe, bar);
}
}
const mostOf = (room, { from, to, colour, most }) => most ?? (colour === COLOURS.red ? Infinity : widestLine(room, from, to));
function drawBeams(ctx, { beams, tint = COLOURS.ink }, room) {
ctx.save();
ctx.globalCompositeOperation = 'lighter';
for (const beam of beams) {
drawBlade(ctx, beam, { cool: beam.colour === COLOURS.ink ? tint : beam.colour, most: mostOf(room, beam) });
}
ctx.restore();
ctx.globalAlpha = 1;
}
function createMarks() {
const byRoom = new WeakMap();
const bars = new WeakMap();
const marksOf = (room) => {
if (!byRoom.has(room)) byRoom.set(room, { beams: [], rested: 0 });
return byRoom.get(room);
};
return {
addBeam: (room, beam) => marksOf(room).beams.push({ ...beam, seconds: beam.left }),
setTint: (room, colour) => { marksOf(room).tint = colour; },
rest: (room, seconds) => { marksOf(room).rested += seconds; },
timeOf: (room) => room.time + marksOf(room).rested,
barOf: (foe) => bars.get(foe)?.shown ?? 0,
heatOf: (foe) => bars.get(foe),
step(room, seconds) {
stepMarks(marksOf(room), seconds);
stepBars(bars, room, seconds);
},
drawBeams: (ctx, room) => drawBeams(ctx, marksOf(room), room),
};
}
},
'src/view/room/slim.js': ($out, $need, $part, $here) => {
Object.assign($out, { widestLine });
const { segmentDistance } = $need('src/core/geometry.js');
const GHOST = { robe: 0.43, least: 0.1 };
function widestLine({ foes }, from, to) {
const gaps = foes.map((foe) => segmentDistance([foe.x, foe.y], { from, to }));
return Math.max(GHOST.least, 2 * (Math.min(...gaps) - GHOST.robe));
}
},
'src/view/room/blade.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawBlade });
const { mixColour } = $need('src/view/cast/ink.js');
const { COLOURS } = $need('src/view/palette.js');
const { fill } = $need('src/view/room/trace.js');
const BLADE = { core: 0.28, glow: 0.9, glowAlpha: 0.24, white: 0.35, fade: 3 };
function traceLens(ctx, { from, to }, width) {
const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
const length = Math.hypot(dx, dy) || 1;
const [nx, ny] = [(-dy / length) * width, (dx / length) * width];
const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
ctx.beginPath();
ctx.moveTo(from[0], from[1]);
ctx.quadraticCurveTo(mx + nx, my + ny, to[0], to[1]);
ctx.quadraticCurveTo(mx - nx, my - ny, from[0], from[1]);
ctx.closePath();
}
function drawBlade(ctx, beam, { cool, most }) {
const heat = Math.max(0, Math.min(1, beam.left / beam.seconds));
const alpha = Math.min(1, heat * BLADE.fade);
const white = Math.max(0, (heat - BLADE.white) / (1 - BLADE.white));
traceLens(ctx, beam, Math.min(most, BLADE.glow * heat));
fill(ctx, cool, BLADE.glowAlpha * alpha);
traceLens(ctx, beam, Math.min(most, BLADE.core * heat));
fill(ctx, mixColour(cool, COLOURS.ink, white), alpha);
}
},
'src/view/room/layer.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawStage, drawLayer });
const { circuitSeed } = $need('src/view/circuits.js');
const { aimOf, drawAimLines } = $need('src/view/room/aim.js');
const { drawBodies, drawCancel, drawDash, drawSpider, joltOf } = $need('src/view/room/cast.js');
const { drawFoes, drawLinks } = $need('src/view/room/foes.js');
const { paintGround, paintVeil, paintWall } = $need('src/view/room/ground.js');
const { drawRisingLock } = $need('src/view/room/padlock.js');
const { powerViewOf } = $need('src/view/room/power-views.js');
const { twistViewOf } = $need('src/view/room/twist-views.js');
function drawCast(pen, scene, look) {
const { room, layer } = scene;
const twist = twistViewOf(room);
twist.floor(pen, scene);
if (scene.preview) twist.aim(pen, scene);
drawAimLines(pen, scene.preview);
if (scene.preview?.power) powerViewOf(scene.preview.power).aim(pen, scene);
drawLinks(pen, scene);
pen.squeeze.draw(pen.ctx, room);
pen.marks.drawBeams(pen.ctx, room);
drawDash(pen, room);
drawFoes(pen, scene);
twist.over(pen, scene);
for (const spider of room.spiders) drawSpider(pen, scene, spider);
if (look.lock && room.over === 'won') drawRisingLock(pen, layer);
paintVeil(pen, layer);
look.behindHero?.();
drawBodies(pen);
if (scene.cancel) drawCancel(pen);
}
function drawStage({ kit: { stage: { ctx } }, actors }, { room }, { colour }) {
paintWall({ ctx, colour }, room);
drawBodies({ ctx, bodies: actors.bodiesOf(room), jolt: null });
}
function drawLayer({ kit, floors, marks, squeeze, actors }, layer, look) {
const { room, spec } = layer;
const { calm } = kit;
const bodies = actors.bodiesOf(room);
const pen = {
ctx: kit.stage.ctx, calm, time: calm ? 0 : look.time, colour: look.colour,
clear: Boolean(kit.stage.world), floors, marks, squeeze, bodies, jolt: joltOf(bodies.blow, kit.effects.tremble()),
};
const wires = floors.wiresOf(spec.shape, circuitSeed(spec.id + spec.index));
const scene = { layer, room, wires, ...aimOf(room, look) };
paintGround(pen, scene);
if (look.live || look.flying || room.over === 'won') drawCast(pen, scene, look);
}
},
'src/view/room/ground.js': ($out, $need, $part, $here) => {
Object.assign($out, { paintWall, paintGround, paintVeil });
const { foeIsOpen, pressureOf } = $need('src/core/room.js');
const { COLOURS } = $need('src/view/palette.js');
const { FRESH_SECONDS, paintFreshPart } = $need('src/view/room/part.js');
const { fill, stroke, traceLine, traceShape } = $need('src/view/room/trace.js');
const TONES = { base: '#04070d', pocket: '#05080f', veil: '#1b0410' };
const HEAT = { from: 0.35, alpha: 0.42, swing: 0.1 };
const BORDER = { seconds: 0.4, width: 0.16, near: 0.001 };
const GAIN = { alpha: 0.24, clear: 0.1, swing: 0.05, rate: 8 };
const LINES = { pocket: 0.08, wall: 0.17 };
const BAND = { alpha: 0.14, side: 0.13, step: 0.16, steps: 3, top: -9, height: 18 };
const VEIL = { most: 0.72, rate: 1.4 };
function paintPart(pen, scene, part) {
const age = pen.marks.timeOf(scene.room) - part.born;
const look = { colour: pen.colour, wires: scene.wires, time: pen.time };
const isOld = pen.calm || age >= FRESH_SECONDS;
if (isOld && !pen.clear) pen.floors.paint(part.shape, look);
if (!isOld) paintFreshPart(pen, { part, age, look });
}
function heatingFoe(room, pocket) {
if (room.foes.some(({ boss }) => boss)) return undefined;
return room.foes.find((foe) => foe.pocket === pocket && foeIsOpen(room, foe));
}
function paintPocket(pen, room, pocket) {
const foe = heatingFoe(room, pocket);
traceShape(pen.ctx, pocket.shape);
if (!pen.clear) fill(pen.ctx, TONES.pocket);
if (!foe) return;
const { shown, phase } = pen.marks.heatOf(foe) ?? { shown: pressureOf(room, foe), phase: 0 };
if (shown <= HEAT.from) return;
const throb = HEAT.alpha + HEAT.swing * Math.sin(pen.calm ? 0 : phase);
fill(pen.ctx, COLOURS.red, (shown - HEAT.from) * throb);
pen.ctx.globalAlpha = 1;
}
function bordersOf(room, { shape, slide }) {
const depthOf = ([left, top]) => left * slide[0] + top * slide[1];
const line = Math.min(...shape.map(depthOf));
const onLine = (corner) => Math.abs(depthOf(corner) - line) < BORDER.near;
return room.pockets
.flatMap((pocket) => pocket.shape.map((from, i) => [from, pocket.shape[(i + 1) % pocket.shape.length]]))
.filter(([from, to]) => onLine(from) && onLine(to));
}
function paintBorders(pen, room) {
if (pen.calm) return;
const fresh = room.claimed.filter((part) => !part.burst && room.time - part.born < BORDER.seconds);
for (const part of fresh) {
const left = 1 - (room.time - part.born) / BORDER.seconds;
for (const [from, to] of bordersOf(room, part)) {
traceLine(pen.ctx, from, to);
pen.ctx.globalAlpha = left * left;
stroke(pen.ctx, COLOURS.ink, BORDER.width * left);
}
}
pen.ctx.globalAlpha = 1;
}
function paintGains(pen, preview) {
if (!preview) return;
const isHit = preview.hits.length > 0;
const alpha = pen.clear && !isHit ? GAIN.clear : GAIN.alpha;
for (const shape of preview.gains) {
traceShape(pen.ctx, shape);
fill(pen.ctx, isHit ? COLOURS.red : pen.colour, alpha + GAIN.swing * Math.sin(pen.time * GAIN.rate));
}
pen.ctx.globalAlpha = 1;
}
function paintBand({ ctx }, room) {
const { band, shape } = room;
if (!band?.rate || room.over) return;
const left = band.x - band.width / 2;
ctx.save();
traceShape(ctx, shape);
ctx.clip();
ctx.fillStyle = COLOURS.ice;
ctx.globalAlpha = BAND.alpha;
ctx.fillRect(left, BAND.top, band.width, BAND.height);
ctx.globalAlpha = BAND.side;
for (let strip = 1; strip <= BAND.steps; strip += 1) {
const wide = strip * BAND.step;
ctx.fillRect(left, BAND.top, wide, BAND.height);
ctx.fillRect(left + band.width - wide, BAND.top, wide, BAND.height);
}
ctx.restore();
ctx.globalAlpha = 1;
}
function paintWall({ ctx, colour }, room) {
traceShape(ctx, room.shape);
stroke(ctx, room.over === 'lost' ? COLOURS.red : colour, LINES.wall);
}
function paintGround(pen, scene) {
const { ctx } = pen;
const { room } = scene;
pen.marks.setTint(room, pen.colour);
traceShape(ctx, room.shape);
if (!pen.clear) fill(ctx, TONES.base);
for (const part of room.claimed) paintPart(pen, scene, part);
for (const pocket of room.pockets) paintPocket(pen, room, pocket);
paintGains(pen, scene.preview);
for (const pocket of room.pockets) {
traceShape(ctx, pocket.shape);
stroke(ctx, pen.colour, LINES.pocket);
}
paintBorders(pen, room);
paintBand(pen, room);
paintWall(pen, room);
}
function paintVeil(pen, layer) {
if (layer.room.over !== 'lost') return;
traceShape(pen.ctx, layer.room.shape);
fill(pen.ctx, TONES.veil, Math.min(VEIL.most, layer.since * VEIL.rate));
pen.ctx.globalAlpha = 1;
}
},
'src/view/room/part.js': ($out, $need, $part, $here) => {
Object.assign($out, { paintFreshPart });
const { halfOf } = $need('src/core/geometry.js');
const { mixColour } = $need('src/view/cast/ink.js');
const { COLOURS } = $need('src/view/palette.js');
const { fill, stroke, traceLine, traceShape } = $need('src/view/room/trace.js');
const CORNERS = 3;
const LOOSE = { seconds: 0.34, gap: 0.25, share: 3, glow: 0.55, lip: 0.08, white: 0.55, open: 0.001, near: 0.001 };
const FLASH = { seconds: 0.18, alpha: 0.5, white: 0.45 };
const FLOW = { seconds: 1.4, fade: 0.4 };
const FRESH_SECONDS = FLOW.seconds;
const depthOf = (slide, [left, top]) => left * slide[0] + top * slide[1];
function lineAt([sx, sy], offset) {
const from = [sx * offset, sy * offset];
return { from, to: [from[0] - sy, from[1] + sx] };
}
const past = (shape, slide, offset) => halfOf(shape, lineAt(slide, offset), -1);
const short = (shape, slide, offset) => halfOf(shape, lineAt(slide, offset), 1);
function paintShape(ctx, shape, { colour, alpha }) {
if (shape.length < CORNERS) return;
traceShape(ctx, shape);
fill(ctx, colour, alpha);
}
function edgeAt(shape, slide, offset) {
const [start, end] = shape.filter((corner) => Math.abs(depthOf(slide, corner) - offset) < LOOSE.near);
return end ? [start, end] : null;
}
function looseOf({ shape, slide }, age) {
const depths = shape.map((corner) => depthOf(slide, corner));
const line = Math.min(...depths);
const widest = Math.min(LOOSE.gap, (Math.max(...depths) - line) / LOOSE.share);
const gap = age < LOOSE.seconds ? widest * (1 - (age / LOOSE.seconds) ** CORNERS) : 0;
const isShut = gap < LOOSE.open;
return { visible: isShut ? shape : past(shape, slide, line + gap), edge: line + gap, open: isShut ? 0 : gap / widest };
}
function paintGap({ ctx, colour }, { shape, slide }, { visible, edge, open }) {
if (!open) return;
paintShape(ctx, short(shape, slide, edge), { colour, alpha: LOOSE.glow });
const lip = edgeAt(visible, slide, edge);
if (!lip) return;
traceLine(ctx, ...lip);
ctx.globalAlpha = open;
stroke(ctx, mixColour(colour, COLOURS.ink, LOOSE.white), LOOSE.lip);
ctx.globalAlpha = 1;
}
function paintFlash({ ctx, colour }, visible, age) {
const left = 1 - age / FLASH.seconds;
if (left <= 0) return;
paintShape(ctx, visible, { colour: mixColour(colour, COLOURS.ink, FLASH.white), alpha: FLASH.alpha * left * left });
ctx.globalAlpha = 1;
}
function paintFreshPart(pen, { part, age, look }) {
const loose = part.burst ? null : looseOf(part, age);
const visible = loose ? loose.visible : part.shape;
if (!pen.clear) pen.floors.paint(visible, { ...look, flow: Math.min(1, (FLOW.seconds - age) / FLOW.fade) });
if (!loose) return;
if (!pen.clear) paintFlash(pen, visible, age);
paintGap(pen, part, loose);
}
Object.assign($out, { FRESH_SECONDS });
},
'src/view/room/foes.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawFoes, drawLinks });
const { foeIsOpen, isShielded, sizeOf } = $need('src/core/room.js');
const { COLOURS, foeColour } = $need('src/view/palette.js');
const { bubbleOf, pointOf } = $need('src/view/room/bubble.js');
const { drawStriker } = $need('src/view/room/cast.js');
const { drawGauge, willBurst } = $need('src/view/room/gauge.js');
const { drawCorners, drawRays } = $need('src/view/room/rays.js');
const { TURN, stroke, traceLine } = $need('src/view/room/trace.js');
const FOE = { darkGain: 1.4 };
const BLINK = { every: 3.4, shut: 0.16, apart: 0.7 };
const SHIELD = { dashes: 6, radius: 0.78, half: 0.05, width: 0.07, alpha: 0.75, turn: 0.5, fly: 0.55, tumble: 1.6 };
const NUMBER = { at: 0.5, room: 0.075 };
const PING = { from: 0.9, gain: 4, width: 0.05, radius: 0.86, grow: 9 };
const LINK = { width: 0.06, alpha: 0.55, clear: 0.86, lit: { width: 0.11, alpha: 1 } };
const WAY = { dash: 0.16, back: 0.24, half: 0.15 };
const alphaOf = (room, foe) => (room.spec.dark ? Math.min(1, foe.seen * FOE.darkGain) : 1);
const blinks = ({ time, calm }, foe) => !calm && !foe.boss && (time + foe.id * BLINK.apart) % BLINK.every < BLINK.shut;
function drawGlance(pen, foe, share) {
if (blinks(pen, foe)) return;
pen.ctx.globalAlpha = share;
pen.bodies.foes.get(foe).drawEyes(pen);
pen.ctx.globalAlpha = 1;
}
function shownOf(turn) {
const away = Math.abs((turn % 1) - NUMBER.at) - NUMBER.room;
return Math.max(0, Math.min(1, away / SHIELD.half));
}
function traceDash(ctx, bubble, { turn, flown, half, size }) {
const [back, front] = [pointOf(bubble, turn - half), pointOf(bubble, turn + half)];
const middle = pointOf(bubble, turn);
const [out, tumble] = [(SHIELD.fly * size * flown) / bubble.radius, SHIELD.tumble * flown];
const left = middle[0] + (middle[0] - bubble.at[0]) * out;
const top = middle[1] + (middle[1] - bubble.at[1]) * out;
const [dx, dy] = [(front[0] - back[0]) / 2, (front[1] - back[1]) / 2];
const [cos, sin] = [Math.cos(tumble) * (1 - flown / 2), Math.sin(tumble) * (1 - flown / 2)];
const [across, down] = [dx * cos - dy * sin, dx * sin + dy * cos];
ctx.moveTo(left - across, top - down);
ctx.lineTo(left + across, top + down);
}
function drawShield({ ctx, time, calm }, foe, flown) {
const alpha = ctx.globalAlpha;
const size = sizeOf(foe);
const bubble = bubbleOf(foe, SHIELD.radius * size);
for (let i = 0; i < SHIELD.dashes; i++) {
const turn = i / SHIELD.dashes + (time * SHIELD.turn) / TURN;
const shown = shownOf(turn);
ctx.globalAlpha = alpha * SHIELD.alpha * (1 - flown) * shown;
ctx.beginPath();
traceDash(ctx, bubble, { turn, flown: calm ? 0 : flown, half: SHIELD.half * shown, size });
stroke(ctx, foeColour(foe.key), SHIELD.width * Math.sqrt(size));
}
ctx.globalAlpha = alpha;
}
function drawPing({ ctx }, foe, colour) {
ctx.globalAlpha = Math.min(1, (foe.seen - PING.from) * PING.gain);
ctx.beginPath();
ctx.arc(foe.x, foe.y, PING.radius * sizeOf(foe) + Math.max(0, 1 - foe.seen) * PING.grow, 0, TURN);
stroke(ctx, colour, PING.width);
}
function drawBody(pen, scene, foe) {
const { ctx } = pen;
const body = pen.bodies.foes.get(foe);
const alpha = ctx.globalAlpha;
const flown = isShielded(scene.room, foe) ? 0 : body.breaking();
const stands = !body.arriving();
if (stands && flown < 1) drawShield(pen, foe, flown);
drawStriker(pen, foe, () => body.draw(pen));
if (!stands || !foeIsOpen(scene.room, foe)) return;
ctx.globalAlpha = alpha * Math.min(flown, 1 - Math.max(0, body.lunge()));
drawGauge(pen, scene, { foe, colour: foeColour(foe.key) });
}
function drawRaysRound(pen, foe) {
const size = sizeOf(foe);
if (size === 1) {
drawRays(pen, [foe.x, foe.y]);
return;
}
pen.ctx.save();
pen.ctx.translate(foe.x, foe.y);
pen.ctx.scale(size, size);
drawRays(pen, [0, 0]);
pen.ctx.restore();
}
function drawFoe(pen, scene, foe) {
const { room, preview } = scene;
const alpha = alphaOf(room, foe);
if (alpha < 1) drawGlance(pen, foe, 1 - alpha);
if (alpha <= 0) return;
pen.ctx.globalAlpha = alpha;
drawBody(pen, scene, foe);
pen.ctx.globalAlpha = alpha;
if (willBurst(preview, foe)) drawRaysRound(pen, foe);
if (preview?.hits.includes(foe)) drawCorners(pen, [foe.x, foe.y], sizeOf(foe));
if (room.spec.dark && foe.seen > PING.from) drawPing(pen, foe, foeColour(foe.key));
pen.ctx.globalAlpha = 1;
}
function drawLiving(pen, scene, strikes) {
for (const foe of scene.room.foes) {
if (pen.bodies.foes.get(foe).lunge() > 0 === strikes) drawFoe(pen, scene, foe);
}
}
function drawFoes(pen, scene) {
pen.bodies.foes.forEach((body) => {
if (!body.isBurst()) return;
pen.ctx.globalAlpha = 1;
body.draw(pen);
});
drawLiving(pen, scene, false);
drawLiving(pen, scene, true);
}
function nextOrder(foes, { order }) {
let next = Infinity;
for (const other of foes) if (other.order > order) next = Math.min(next, other.order);
return next;
}
function linkColour(room, first, second) {
if (first.key === undefined) return second.order === nextOrder(room.foes, first) ? COLOURS.ink : null;
return first.id < second.id && room.twist.links(room, first, second) ? foeColour(first.key) : null;
}
function wayBetween(first, second) {
const [dx, dy] = [second.x - first.x, second.y - first.y];
const far = Math.hypot(dx, dy);
return { dx: dx / far, dy: dy / far, far };
}
function traceArrow(ctx, { dx, dy }, [left, top]) {
const [back, down] = [left - dx * WAY.back, top - dy * WAY.back];
ctx.beginPath();
ctx.moveTo(back - dy * WAY.half, down + dx * WAY.half);
ctx.lineTo(left, top);
ctx.lineTo(back + dy * WAY.half, down - dx * WAY.half);
}
function linkBetween({ room, preview }, first, second) {
if (room.spec.dark && (first.seen <= 0 || second.seen <= 0)) return null;
const colour = linkColour(preview?.after ?? room, first, second);
const way = wayBetween(first, second);
const clear = [LINK.clear * sizeOf(first), LINK.clear * sizeOf(second)];
return colour && way.far > clear[0] + clear[1] ? { colour, way, clear } : null;
}
function drawLink(ctx, scene, { first, second }) {
const link = linkBetween(scene, first, second);
if (!link) return;
const { colour, way, clear: [near, far] } = link;
const { alpha, width } = [first, second].every((foe) => willBurst(scene.preview, foe)) ? LINK.lit : LINK;
const isPair = first.key !== undefined;
const end = [second.x - way.dx * far, second.y - way.dy * far];
ctx.globalAlpha = alpha;
ctx.setLineDash(isPair ? [] : [WAY.dash, WAY.dash]);
traceLine(ctx, [first.x + way.dx * near, first.y + way.dy * near], end);
stroke(ctx, colour, width);
ctx.setLineDash([]);
if (isPair) return;
traceArrow(ctx, way, end);
stroke(ctx, colour, width);
}
function drawLinksFrom(ctx, scene, first) {
for (const second of scene.room.foes) if (first !== second) drawLink(ctx, scene, { first, second });
}
const isMarked = ({ key, order }) => key !== undefined || order !== undefined;
function drawLinks({ ctx }, scene) {
const { foes, over } = scene.room;
if (over || !foes.some(isMarked)) return;
for (const first of foes) drawLinksFrom(ctx, scene, first);
ctx.globalAlpha = 1;
}
},
'src/view/room/rays.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawRays, drawCorners });
const { COLOURS } = $need('src/view/palette.js');
const { TURN, stroke } = $need('src/view/room/trace.js');
const RAYS = { count: 8, width: 0.08, from: 0.95, to: 1.35, spin: 1.5, alpha: 0.75, swing: 0.25, rate: 18 };
const CORNERS = { width: 0.14, reach: 1.05, swing: 0.1, rate: 16, inner: 0.6 };
const DIAGONALS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
function drawRays({ ctx, time }, [left, top]) {
ctx.beginPath();
for (let i = 0; i < RAYS.count; i++) {
const angle = (i / RAYS.count) * TURN + time * RAYS.spin;
const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
ctx.moveTo(left + dx * RAYS.from, top + dy * RAYS.from);
ctx.lineTo(left + dx * RAYS.to, top + dy * RAYS.to);
}
ctx.globalAlpha = RAYS.alpha + RAYS.swing * Math.sin(time * RAYS.rate);
stroke(ctx, COLOURS.ink, RAYS.width);
ctx.globalAlpha = 1;
}
function drawCorners({ ctx, time }, [left, top], size = 1) {
const reach = (CORNERS.reach + CORNERS.swing * Math.sin(time * CORNERS.rate)) * size;
ctx.globalAlpha = 1;
ctx.beginPath();
for (const [sx, sy] of DIAGONALS) {
ctx.moveTo(left + sx * reach, top + sy * reach);
ctx.lineTo(left + sx * reach * CORNERS.inner, top + sy * reach * CORNERS.inner);
}
stroke(ctx, COLOURS.red, CORNERS.width);
}
},
'src/view/room/cast.js': ($out, $need, $part, $here) => {
Object.assign($out, { joltOf, drawStriker, drawSpider, drawDash, drawBodies, drawCancel });
const { holds, rimPoint, rimPosition } = $need('src/core/geometry.js');
const { COLOURS } = $need('src/view/palette.js');
const { drawCorners, drawRays } = $need('src/view/room/rays.js');
const { widestLine } = $need('src/view/room/slim.js');
const { TURN, drawCross, paint, stroke, traceLine } = $need('src/view/room/trace.js');
const CANCEL = { reach: 0.36, width: 0.13, edge: 0.26 };
const TREMBLE = 0.07;
const SPIDER = { far: 9, sense: 5 };
const WAY = { first: 1.3, last: 0.9, gap: 0.7, radius: 0.12, grow: 0.07, speed: 1.4, come: 0.2 };
const GLOW = [{ width: 0.8, alpha: 0.35, core: false }, { width: 0.34, alpha: 0.8, core: false }, { width: 0.13, alpha: 1, core: true }];
const closenessOf = (spider) => Math.max(0, 1 - (spider.gap ?? SPIDER.far) / SPIDER.sense);
function wayLeft({ rim, hero }, spider) {
const ahead = (rimPosition(rim, [hero.x, hero.y]) - spider.at) * spider.turn;
return ((ahead % rim.length) + rim.length) % rim.length;
}
function drawWay({ ctx, time, calm }, room, spider) {
if (room.over || spider.fleeing > 0 || !spider.turn) return;
const end = wayLeft(room, spider) - WAY.last;
const close = closenessOf(spider);
const radius = WAY.radius + WAY.grow * close;
ctx.beginPath();
for (let along = WAY.first + ((time * WAY.speed) % WAY.gap); along < end; along += WAY.gap) {
const [left, top] = rimPoint(room.rim, spider.at + along * spider.turn);
ctx.moveTo(left + radius, top);
ctx.arc(left, top, radius, 0, TURN);
}
paint(ctx, COLOURS.red, calm ? 1 : Math.min(1, room.time / WAY.come));
}
function willSquash(preview, at) {
return Boolean(preview && !preview.hits.length && preview.parts.some((shape) => holds(shape, at)));
}
function joltOf(blow, swing) {
if (!blow || !swing) return null;
const { way, who, striker } = blow;
return { shift: [way[0] * TREMBLE * swing, way[1] * TREMBLE * swing], who, striker };
}
function drawStriker({ ctx, jolt }, thing, draw) {
ctx.save();
if (jolt?.striker === thing) ctx.translate(...jolt.shift);
draw();
ctx.restore();
}
function drawSpider(pen, { room, preview }, spider) {
const body = pen.bodies.spiders.get(spider);
if (spider.away > 0) {
body.draw(pen);
return;
}
const at = rimPoint(room.rim, spider.at).slice(0, 2);
const scared = willSquash(preview, at);
drawWay(pen, room, spider);
drawStriker(pen, spider, () => body.draw(pen, { scared }));
if (scared) drawRays(pen, at);
if (preview?.bites.includes(spider)) drawCorners(pen, body.pose()?.at ?? at);
}
function drawDash(pen, room) {
if (!room.dash) return;
const { ctx } = pen;
ctx.save();
ctx.globalCompositeOperation = 'lighter';
ctx.lineCap = 'round';
for (const path of room.dash.paths.filter((one) => one.head)) {
const colour = path.who === 'twin' ? COLOURS.violet : pen.colour;
const most = widestLine(room, path.from, path.head);
for (const { width, alpha, core } of GLOW) {
ctx.globalAlpha = alpha;
traceLine(ctx, path.from, path.head);
stroke(ctx, core ? COLOURS.ink : colour, Math.min(width, most));
}
}
ctx.restore();
}
function drawBodies({ ctx, bodies, jolt }) {
for (const who of ['twin', 'hero']) bodies[who]?.draw({ ctx, shift: jolt?.who === who ? jolt.shift : null });
}
function drawCancel({ ctx, bodies }) {
drawCross(ctx, bodies.hero.pose().chest, { ...CANCEL, colour: COLOURS.ink });
}
},
'src/view/room/hear.js': ($out, $need, $part, $here) => {
Object.assign($out, { hearRoomEvent });
const { blowWay } = $need('src/view/cast/actors.js');
const { COLOURS, foeColour, powerColour, sectorColour } = $need('src/view/palette.js');
const { powerViewOf } = $need('src/view/room/power-views.js');
const { placeWords } = $need('src/view/room/say.js');
const { twistViewOf } = $need('src/view/room/twist-views.js');
const BUZZ = { burst: 14, hit: 45, saved: 18 };
const DASH = {
whoosh: { seconds: 0.16, volume: 0.2, highpass: 700, to: 1500 },
zip: { from: 230, to: 820, seconds: 0.12, type: 'sawtooth', volume: 0.07 },
sparks: { count: 12, spread: 1, speed: 11 },
};
const BOUNCE = { from: 1568, to: 880, seconds: 0.03, type: 'sine', volume: 0.02, kind: 'bounce' };
const CUT = {
beam: 0.32,
sparks: { count: 10, spread: 2.4, speed: 8 },
kick: { least: 2, gain: 14, most: 6 },
real: 0.01,
big: 0.3,
freeze: 0.07,
notes: { most: 9, least: 2, gain: 14, base: 196, from: 4, delay: 0.03, gap: 0.03 },
note: { seconds: 0.13, type: 'triangle', volume: 0.1 },
thud: { from: 130, to: 40, seconds: 0.24, type: 'sine' },
thudVolume: { least: 0.12, gain: 0.4 },
hiss: { seconds: 0.2, highpass: 120, lowpass: 4200, to: 300 },
hissVolume: { least: 0.08, gain: 0.3 },
dud: { from: 260, to: 150, seconds: 0.1, type: 'triangle', volume: 0.2 },
};
const NEAR_MISS = {
slow: { factor: 0.3, seconds: 0.2 },
ring: { inner: 1, radius: 1.35, seconds: 0.2, colour: COLOURS.ink, width: 0.05 },
chirp: { from: 1200, to: 2100, seconds: 0.16, type: 'sine', volume: 0.12 },
};
const REACH = {
ring: { up: 1.45, down: 1.45, side: 1.45 }, flash: { up: 1.3, down: 1.3, side: 1.3 }, lock: { up: 2, down: 1.15, side: 1.2 },
};
const BURST = {
freeze: 0.08,
sliced: 0.04,
kick: { least: 5, gain: 1, most: 9 },
sparks: { count: 26, speed: 13 },
glints: { count: 8, speed: 7, colour: COLOURS.ink },
ring: { radius: 2.4, seconds: 0.35, colour: COLOURS.ink, width: 0.1 },
boom: { seconds: 0.4, highpass: 90, lowpass: 7000, to: 200 },
thump: { from: 240, to: 45, seconds: 0.34, type: 'triangle' },
volume: { least: 0.5, gain: 0.05, most: 0.7 },
climb: { from: 2, to: 4, step: 2, base: 392, top: 784 },
note: { seconds: 0.24, type: 'square', volume: 0.13, kind: 'burst' },
};
const WORD = { size: 0.9, grow: 0.15 };
const SQUASH = {
kick: 6,
sparks: { count: 26, speed: 10, colour: COLOURS.red },
ring: { radius: 2, seconds: 0.35, colour: COLOURS.red, width: 0.1 },
crunch: { seconds: 0.24, volume: 0.45, highpass: 200, lowpass: 3000, to: 200 },
fall: { from: 520, to: 120, seconds: 0.2, type: 'square', volume: 0.12 },
};
const HIDE = { seconds: 0.22, volume: 0.08, highpass: 2600, to: 1200 };
const RETURN = {
scratch: { seconds: 0.3, volume: 0.12, highpass: 2200, to: 5200 },
growl: { from: 90, to: 160, seconds: 0.3, type: 'sawtooth', volume: 0.06 },
};
const HIT = {
beam: 0.6,
freeze: 0.24,
kick: 10,
flash: 0.26,
sparks: { count: 30, speed: 12, colour: COLOURS.red },
ring: { inner: 1, radius: 2.3, seconds: 0.4, colour: COLOURS.red, width: 0.12 },
crash: { seconds: 0.35, volume: 0.42, highpass: 80, to: 240 },
fall: { from: 300, to: 50, seconds: 0.4, type: 'sawtooth', volume: 0.2 },
};
const SAVED = {
beam: 0.45,
freeze: 0.12,
kick: 4,
sparks: { count: 12, speed: 8 },
ring: { inner: 2.3, radius: 0.8, seconds: 0.4, width: 0.14 },
crash: { seconds: 0.18, volume: 0.2, highpass: 300, to: 900 },
};
const LOST = { from: 180, to: 40, seconds: 0.7, type: 'square', volume: 0.11, delay: 0.25 };
const WON = {
flash: 0.12,
steps: Object.freeze('2 4 6 9'.split(' ').map(Number)),
base: 392,
delay: 0.1,
gap: 0.06,
note: { seconds: 0.22, type: 'triangle', volume: 0.13 },
ring: { radius: 3.4, seconds: 0.5, width: 0.1 },
};
const glide = (sound, { from, ...look }) => sound.tone(from, look);
const spray = (effects, at, { count, ...look }) => effects.burst(at, count, look);
const grow = ({ least, gain, most = 1 }, amount) => Math.min(most, least + gain * amount);
const backOf = (path) => Math.atan2(-path.dir[1], -path.dir[0]);
const wayTo = (from, to) => [to[0] - from[0], to[1] - from[1]];
const heroOf = ({ room }) => [room.hero.x, room.hero.y];
function hearDash({ effects, sound, colour }, { paths }) {
sound.noise(DASH.whoosh);
glide(sound, DASH.zip);
for (const path of paths) {
const tint = path.who === 'twin' ? COLOURS.violet : colour;
spray(effects, path.from, { ...DASH.sparks, colour: tint, dir: backOf(path) });
}
}
function hearBounce({ sound }) {
glide(sound, BOUNCE);
}
function playGain({ effects, sound }, gain) {
if (gain > CUT.big) effects.freeze(CUT.freeze);
const { most, least, base, from, delay, gap } = CUT.notes;
const count = Math.min(most, least + Math.floor(gain * CUT.notes.gain));
for (let i = 0; i < count; i++) sound.tone(sound.note(from + i, base), { ...CUT.note, delay: delay + i * gap });
glide(sound, { ...CUT.thud, volume: grow(CUT.thudVolume, gain) });
sound.noise({ ...CUT.hiss, volume: grow(CUT.hissVolume, gain) });
}
function hearNearMiss(scene, near) {
const { effects, sound, layer, close } = scene;
if (close.left > 0 && !layer.room.over) {
close.left -= 1;
say(scene, near[0], { text: 'NEAR MISS', reach: REACH.ring });
}
effects.slow(NEAR_MISS.slow.factor, NEAR_MISS.slow.seconds);
for (const at of near) effects.ring(at, NEAR_MISS.ring);
glide(sound, NEAR_MISS.chirp);
}
const burstsNow = (room) => room.over === 'won' || room.fuse > 0;
function hearCut(scene, cut) {
const { effects, marks, squeeze, layer, colour } = scene;
const { paths, gain, near, answered } = cut;
const ink = cut.parts.length || answered || burstsNow(layer.room) ? COLOURS.ink : COLOURS.pale;
for (const path of paths) {
marks.addBeam(layer.room, { from: path.from, to: path.to, left: CUT.beam, colour: ink });
spray(effects, path.to, { ...CUT.sparks, colour, dir: backOf(path) });
}
squeeze.hear(layer.room, cut);
effects.kick(paths[0].dir, grow(CUT.kick, gain));
if (gain > CUT.real) playGain(scene, gain);
else if (!answered && !layer.room.over) glide(scene.sound, CUT.dud);
if (near.length) hearNearMiss(scene, near);
}
function playBurst(sound, chain) {
const volume = grow(BURST.volume, chain);
const { from, to, step, base, top } = BURST.climb;
sound.noise({ ...BURST.boom, volume });
glide(sound, { ...BURST.thump, volume });
sound.tone(sound.note(from + chain * step, base), { ...BURST.note, to: sound.note(to + chain * step, top) });
}
function say({ effects, layer: { room } }, point, { text, reach, size = WORD.size, seconds, spare = false, ...more }) {
const { at, rises, free } = placeWords(room, point, { text, size, reach });
if (spare && free < 0) return;
const stay = seconds ? { seconds, rise: 0 } : {};
effects.word(at, text, { colour: COLOURS.ink, size, ...(rises ? {} : { rise: 0 }), ...stay, ...more });
}
function sayChain(scene, event) {
const { room, last } = scene.layer;
const reach = last && room.over === 'won' ? REACH.lock : REACH.flash;
const more = event.chain - 1;
say(scene, [event.x, event.y], { text: `${event.chain} AT ONCE`, reach, size: WORD.size + more * WORD.grow, rank: more - 1 });
}
function hearBurst(scene, event) {
const { effects, sound, layer } = scene;
const at = [event.x, event.y];
const { chain, sliced } = event;
effects.freeze(sliced ? BURST.sliced : BURST.freeze);
effects.kick(wayTo(heroOf(layer), at), grow(BURST.kick, chain - 1));
spray(effects, at, { ...BURST.sparks, colour: foeColour(event.key) });
spray(effects, at, BURST.glints);
if (!sliced && !event.boss) effects.ring(at, BURST.ring);
playBurst(sound, chain);
if (chain > 1) sayChain(scene, event);
sound.buzz(BUZZ.burst);
}
function hearSquash({ effects, sound, layer }, event) {
const at = [event.x, event.y];
effects.kick(wayTo(heroOf(layer), at), SQUASH.kick);
spray(effects, at, SQUASH.sparks);
effects.ring(at, SQUASH.ring);
sound.noise(SQUASH.crunch);
glide(sound, SQUASH.fall);
}
function hearHide({ sound }) {
sound.noise(HIDE);
}
function hearReturn(scene, { x, y }) {
const { sound } = scene;
say(scene, [x, y], { text: 'IT IS BACK', reach: REACH.ring });
sound.noise(RETURN.scratch);
glide(sound, RETURN.growl);
}
function markStopped({ marks, layer: { room } }, paths, look) {
for (const path of paths ?? []) {
if (path.head) marks.addBeam(room, { from: path.from, to: path.head, ...look });
}
}
function hearSaved(scene, event) {
const { effects, sound, layer } = scene;
const at = [event.x, event.y];
const colour = event.free ? COLOURS.ink : powerColour(layer.room.spec.power);
markStopped(scene, event.paths, { left: SAVED.beam, colour });
effects.freeze(SAVED.freeze);
effects.kick(blowWay(layer.room, event), SAVED.kick);
spray(effects, at, { ...SAVED.sparks, colour });
effects.ring(at, { ...SAVED.ring, colour });
sound.noise(SAVED.crash);
sound.buzz(BUZZ.saved);
}
function hearLostHeart(scene, event) {
const { effects, sound, layer } = scene;
const at = [event.x, event.y];
markStopped(scene, event.paths, { left: HIT.beam, colour: COLOURS.red });
effects.freeze(HIT.freeze);
effects.quake();
effects.kick(blowWay(layer.room, event), HIT.kick);
effects.flash(COLOURS.red, HIT.flash);
spray(effects, at, HIT.sparks);
effects.ring(at, HIT.ring);
sound.noise(HIT.crash);
glide(sound, HIT.fall);
sound.buzz(BUZZ.hit);
}
const hearHit = (scene, event) => (event.saved ? hearSaved : hearLostHeart)(scene, event);
function hearLost({ sound }) {
glide(sound, LOST);
}
function hearWon({ effects, sound, layer, colour, calm }) {
effects.flash(COLOURS.green, WON.flash);
WON.steps.forEach((step, i) => {
sound.tone(sound.note(step, WON.base), { ...WON.note, delay: WON.delay + i * WON.gap });
});
if (layer.hole && !calm) effects.ring(layer.hole, { ...WON.ring, colour });
}
const HANDLERS = {
dash: hearDash, bounce: hearBounce, cut: hearCut, burst: hearBurst,
squash: hearSquash, hide: hearHide, spider: hearReturn, hit: hearHit, lost: hearLost, won: hearWon,
};
function hearRoomEvent({ kit, marks, squeeze, actors, close }, gameEvent, state) {
if (gameEvent.type !== 'room' || !state.run) return;
const { layers, sector } = state.run;
const layer = layers.find((one) => one.index === gameEvent.layer) ?? layers.at(-1);
const { event } = gameEvent;
if (!layer) return;
actors.hear(layer.room, event);
const { effects, sound, calm } = kit;
const scene = { effects, sound, calm, marks, squeeze, close, layer, colour: sectorColour(sector) };
HANDLERS[event.type]?.(scene, event);
const speaking = { ...scene, say: (point, words) => say(scene, point, words) };
twistViewOf(layer.room).hear(speaking, event);
if (event.type === 'power') powerViewOf(event).hear(speaking, event);
}
},
'src/view/room/say.js': ($out, $need, $part, $here) => {
Object.assign($out, { placeWords });
const { holds } = $need('src/core/geometry.js');
const { RULES, radiusOf } = $need('src/core/room.js');
const { extent } = $need('src/view/camera.js');
const { hold } = $need('src/view/cast/springs.js');
const { PLATE, WORD_CLIMB } = $need('src/view/effects.js');
const LETTER = 0.2;
const BODY = 0.8;
const AHEAD = 0.4;
const IN_WALL = 0.5;
function bodiesOf({ hero, twin, foes }) {
const heroes = [hero, twin].filter(Boolean).map(({ x, y }) => ({ x, y, half: BODY }));
const ghosts = [0, AHEAD].flatMap((time) => foes.map((foe) => (
{ x: foe.x + foe.dx * foe.speed * time, y: foe.y + foe.dy * foe.speed * time, half: BODY + radiusOf(foe) - RULES.radius })));
return [...heroes, ...ghosts];
}
function spotsBeside([left, top], { up, down, side }, { wide, high }) {
return [
{ at: [left, top - up - high], climb: WORD_CLIMB, away: 1 }, { at: [left, top + down + high], climb: 0, away: 1 },
{ at: [left + side + wide, top], climb: 0, away: 0 }, { at: [left - side - wide, top], climb: 0, away: 0 },
];
}
function settled(spot, { shape, bodies }, { wide, high }) {
const { climb, away } = spot;
const before = [wide, climb + high];
const at = spot.at.map((value, axis) => {
const [least, most] = extent(shape, axis);
return hold(value, least + before[axis], most - [wide, high][axis]);
});
const [left, right, top, bottom] = [at[0] - wide, at[0] + wide, at[1] - climb - high, at[1] + high];
const gaps = bodies.map((body) => (
Math.hypot(Math.max(0, left - body.x, body.x - right), Math.max(0, top - body.y, body.y - bottom)) - body.half
));
const inside = [[left, top], [right, top], [left, bottom], [right, bottom]].every((corner) => holds(shape, corner));
return { at, rises: climb > 0, free: Math.min(inside ? 0 : -IN_WALL, -Math.abs(at[away] - spot.at[away]), ...gaps) };
}
function placeWords(room, point, { text, size, reach }) {
const half = { wide: size * (LETTER * text.length + PLATE.side), high: size / 2 };
const ground = { shape: room.shape, bodies: bodiesOf(room) };
const spots = spotsBeside(point, reach, half).map((spot) => settled(spot, ground, half));
return spots.find(({ free }) => free >= 0) ?? spots.reduce((best, spot) => (spot.free > best.free ? spot : best));
}
},
'src/view/effects.js': ($out, $need, $part, $here) => {
Object.assign($out, { createEffects });
const { createSpring, follow } = $need('src/view/cast/springs.js');
const { COLOURS, FONT } = $need('src/view/palette.js');
const KICK_SPRING = { rate: 22, damping: 0.5 };
const KICK_REACH = 12;
const FLASH_DECAY = 2.2;
const FLASH_GAP = 0.34;
const FLASH_ALPHA = 0.35;
const START_FRAME = { x: 0, y: 0, k: 1 };
const TURN = Math.PI * 2;
const TREMBLE_RATE = 29;
const SLOW_END = 0.1;
const CALM_SHARE = 3;
const SPARK = { colour: COLOURS.teal, speed: 7, life: 0.45, size: 0.13, dir: null, spread: TURN, drag: 4 };
const SPEED = { least: 0.35, range: 0.9 };
const LIFE = { least: 0.5, range: 0.8 };
const SIZE = { least: 0.5, range: 1 };
const SPARK_FADE = 1.6;
const SPARK_SHRUNK = 0.3;
const RING = { radius: 1.2, seconds: 0.35, colour: COLOURS.teal, width: 0.12 };
const RING_GROWTH = { start: 0.25, ease: 3, thinnest: 0.02 };
const WORD = { colour: COLOURS.ink, size: 0.7, seconds: 1, rise: 1.12, rank: 0 };
const WORD_CLIMB = WORD.seconds * WORD.rise;
const WORD_FADE = 0.15;
const PLATE = { alpha: 0.85, side: 0.25, high: 1.1 };
const vary = ({ least, range }) => least + Math.random() * range;
function makeSpark(at, look) {
const { dir, spread } = look;
const angle = dir === null ? Math.random() * TURN : dir + (Math.random() - 1 / 2) * spread;
const speed = look.speed * vary(SPEED);
return {
x: at[0], y: at[1], vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
left: look.life * vary(LIFE), life: look.life, size: look.size * vary(SIZE),
colour: look.colour, drag: look.drag,
};
}
function moveSpark(spark, seconds) {
spark.left -= seconds;
spark.vx -= spark.vx * spark.drag * seconds;
spark.vy -= spark.vy * spark.drag * seconds;
spark.x += spark.vx * seconds;
spark.y += spark.vy * seconds;
}
function drawSpark(ctx, spark) {
const { left, life, size, colour } = spark;
const side = size * Math.min(1, left / life + SPARK_SHRUNK);
ctx.globalAlpha = Math.min(1, (left / life) * SPARK_FADE);
ctx.fillStyle = colour;
ctx.fillRect(spark.x - side / 2, spark.y - side / 2, side, side);
}
function drawRing(ctx, ring) {
const { inner, radius, width, colour, left, life } = ring;
const done = 1 - left / life;
const grown = 1 - (1 - done) ** RING_GROWTH.ease;
ctx.globalAlpha = 1 - done;
ctx.strokeStyle = colour;
ctx.lineWidth = width * (1 - done) + RING_GROWTH.thinnest;
ctx.beginPath();
ctx.arc(ring.x, ring.y, inner + (radius - inner) * grown, 0, TURN);
ctx.stroke();
}
function drawWord(ctx, word) {
const { text, colour, size, left } = word;
const shown = Math.min(1, left / WORD_FADE);
ctx.font = `${size}px ${FONT}`;
const wide = ctx.measureText(text).width + 2 * PLATE.side * size;
const high = PLATE.high * size;
ctx.globalAlpha = shown * PLATE.alpha;
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(word.x - wide / 2, word.y - high / 2, wide, high);
ctx.globalAlpha = shown;
ctx.fillStyle = colour;
ctx.fillText(text, word.x, word.y);
}
function drawLight(ctx, { sparks, rings }) {
ctx.save();
ctx.globalCompositeOperation = 'lighter';
for (const spark of sparks) drawSpark(ctx, spark);
for (const ring of rings) drawRing(ctx, ring);
ctx.restore();
}
function drawWords(ctx, { words }) {
ctx.save();
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
for (const word of words) drawWord(ctx, word);
ctx.restore();
}
function moveInto(item, from, to) {
item.x = (from.x + item.x * from.k - to.x) / to.k;
item.y = (from.y + item.y * from.k - to.y) / to.k;
}
function makeRing(at, look) {
const { radius, seconds, colour, width, inner = radius * RING_GROWTH.start } = { ...RING, ...look };
return { x: at[0], y: at[1], inner, radius, colour, width, left: seconds, life: seconds };
}
function stepLive(live, seconds) {
for (const spark of live.sparks) moveSpark(spark, seconds);
for (const ring of live.rings) ring.left -= seconds;
for (const word of live.words) {
word.left -= seconds;
word.y -= seconds * word.rise;
}
for (const kind of Object.keys(live)) live[kind] = live[kind].filter((item) => item.left > 0);
}
function rebaseLive(live, from, to) {
const ratio = from.k / to.k;
for (const item of Object.values(live).flat()) moveInto(item, from, to);
for (const spark of live.sparks) {
spark.vx *= ratio;
spark.vy *= ratio;
spark.size *= ratio;
}
for (const ring of live.rings) {
ring.inner *= ratio;
ring.radius *= ratio;
ring.width *= ratio;
}
for (const word of live.words) word.size *= ratio;
}
function createLive(calm) {
const live = { sparks: [], rings: [], words: [] };
return {
burst(at, count, look) {
const full = { ...SPARK, ...look };
const total = calm ? Math.ceil(count / CALM_SHARE) : count;
for (let i = 0; i < total; i++) live.sparks.push(makeSpark(at, full));
},
ring: (at, look) => live.rings.push(makeRing(at, look)),
word(at, text, look) {
const { seconds, ...rest } = { ...WORD, ...look };
if (live.words.some(({ rank }) => rank > rest.rank)) return;
live.words = [{ x: at[0], y: at[1], text, ...rest, left: seconds }];
},
step: (seconds) => stepLive(live, seconds),
rebase: (from, to) => rebaseLive(live, from, to),
drawLight: (ctx) => drawLight(ctx, live),
drawWords: (ctx) => drawWords(ctx, live),
};
}
function trembleOf({ hold, quaking }) {
if (!quaking || hold <= 0) return 0;
return Math.cos(TURN * TREMBLE_RATE * (quaking - hold)) * Math.min(1, hold / quaking);
}
function createClock(calm) {
const time = { hold: 0, slowLeft: 0, slowFactor: 1, quaking: 0 };
return {
freeze(seconds) {
time.hold = Math.max(time.hold, seconds);
},
quake() {
if (!calm) time.quaking = time.hold;
},
tremble: () => trembleOf(time),
slow(factor, seconds) {
if (!calm) Object.assign(time, { slowFactor: factor, slowLeft: seconds });
},
step: (seconds) => stepClock(time, seconds),
};
}
function paceOf({ slowLeft, slowFactor }) {
return 1 - (1 - slowFactor) * Math.min(1, slowLeft / SLOW_END);
}
function stepClock(time, seconds) {
time.slowLeft = Math.max(0, time.slowLeft - seconds);
if (time.hold > 0) {
time.hold -= seconds;
if (time.hold <= 0) time.quaking = 0;
return 0;
}
return seconds * paceOf(time);
}
function push({ x, y }, [wayX, wayY], pixels) {
const length = Math.hypot(wayX, wayY);
if (!length) return;
const left = x.value + (wayX / length) * pixels;
const top = y.value + (wayY / length) * pixels;
const share = Math.min(1, KICK_REACH / Math.hypot(left, top));
Object.assign(x, { value: left * share, speed: 0 });
Object.assign(y, { value: top * share, speed: 0 });
}
function createScreen(calm) {
const view = { x: createSpring(), y: createSpring(), now: 0, flashedAt: -Infinity, colour: '', alpha: 0 };
return {
light: view,
shift: () => ({ x: view.x.value, y: view.y.value }),
kick(direction, pixels) {
if (!calm) push(view, direction, pixels);
},
flash(colour, alpha = FLASH_ALPHA) {
if (calm || view.now - view.flashedAt < FLASH_GAP) return;
Object.assign(view, { colour, alpha, flashedAt: view.now });
},
step: (seconds) => stepScreen(view, seconds),
};
}
function stepScreen(view, seconds) {
view.now += seconds;
view.alpha = Math.max(0, view.alpha - seconds * FLASH_DECAY);
follow(view.x, 0, { ...KICK_SPRING, seconds });
follow(view.y, 0, { ...KICK_SPRING, seconds });
}
function drawFlash(stage, light) {
if (light.alpha <= 0) return;
const { ctx, size } = stage;
stage.usePixels();
ctx.save();
ctx.globalAlpha = light.alpha;
ctx.fillStyle = light.colour;
ctx.fillRect(0, 0, size.width, size.height);
ctx.restore();
}
function stepAll({ clock, screen, live }, seconds) {
screen.step(seconds);
const simulated = clock.step(seconds);
live.step(simulated);
return simulated;
}
function drawThings(stage, frame, draw) {
stage.useFrame(frame);
draw(stage.ctx);
stage.usePixels();
}
function createEffects(calm) {
const parts = { clock: createClock(calm), screen: createScreen(calm), live: createLive(calm) };
const { clock, screen, live } = parts;
const effects = {
frame: START_FRAME,
burst: live.burst,
ring: live.ring,
word: live.word,
freeze: clock.freeze, quake: clock.quake, tremble: clock.tremble,
slow: clock.slow,
kick: screen.kick, flash: screen.flash, shift: screen.shift,
step: (seconds) => stepAll(parts, seconds),
rebase(to) {
live.rebase(effects.frame, to);
effects.frame = to;
},
draw: (stage) => drawThings(stage, effects.frame, live.drawLight),
drawWords: (stage) => drawThings(stage, effects.frame, live.drawWords),
drawLight: (stage) => drawFlash(stage, screen.light),
};
return effects;
}
Object.assign($out, { WORD_CLIMB, PLATE });
},
'src/view/cast/actors.js': ($out, $need, $part, $here) => {
Object.assign($out, { useSpider, blowWay, createActors });
const { rimPoint, segmentDistance } = $need('src/core/geometry.js');
const { COLOURS } = $need('src/view/palette.js');
const { createFoe } = $need('src/view/cast/foe/index.js');
const { createHero } = $need('src/view/cast/hero/index.js');
const { createWall, placeOn } = $need('src/view/cast/wall.js');
const { unitOf, wayTo } = $need('src/view/cast/ways.js');
const SMALL = { half: 0.5, high: 0.45, body: 0.45, eye: 0.11, ahead: 0.18, apart: 0.16 };
function disc(ctx, [left, top], radius) {
ctx.beginPath();
ctx.arc(left, top, radius, 0, Math.PI * 2);
ctx.fill();
}
function drawSmall(ctx, stand, turn) {
ctx.fillStyle = COLOURS.red;
disc(ctx, placeOn(stand, [0, SMALL.high]), SMALL.body);
ctx.fillStyle = COLOURS.ink;
for (const side of [-1, 1]) {
disc(ctx, placeOn(stand, [turn * SMALL.ahead + side * SMALL.apart, SMALL.high]), SMALL.eye);
}
}
function createSmallSpider(room, spider) {
const wall = createWall(room.rim);
const standNow = () => (spider.away > 0 || room.over === 'won' ? null : wall.standAt(spider.at, SMALL.half));
return {
hear() {},
step() {},
pose() {
const stand = standNow();
return stand && { at: placeOn(stand, [0, SMALL.high]) };
},
draw({ ctx }) {
const stand = standNow();
if (stand) drawSmall(ctx, stand, spider.turn ?? 1);
},
};
}
let createSpiderBody = createSmallSpider;
function useSpider(createBody) {
createSpiderBody = createBody;
}
function struckPath({ x, y, paths }) {
const gapOf = ({ from, head }) => segmentDistance([x, y], { from, to: head ?? from });
return paths && [...paths].sort((one, other) => gapOf(one) - gapOf(other))[0];
}
function blowWay(room, event) {
const path = struckPath(event);
const body = room[event.who] ?? room.hero;
return path ? [-path.dir[0], -path.dir[1]] : wayTo([event.x, event.y], [body.x, body.y]);
}
function strikerOf(room, { x, y, by }) {
if (['boss', 'strike'].includes(by)) return room.foes.find((foe) => foe.boss);
const placeOf = by === 'foe' ? (foe) => [foe.x, foe.y] : (spider) => rimPoint(room.rim, spider.at);
const gapOf = (one) => Math.hypot(...wayTo([x, y], placeOf(one)));
return [...(by === 'foe' ? room.foes : room.spiders)].sort((one, other) => gapOf(one) - gapOf(other))[0];
}
const blowOf = (room, event) => ({
way: unitOf(blowWay(room, event), [0, 0]), who: struckPath(event)?.who ?? 'hero', striker: strikerOf(room, event),
});
function createBodies(room) {
return {
hero: createHero(room, 'hero'),
twin: room.twin ? createHero(room, 'twin') : null,
foes: new Map(room.foes.map((foe) => [foe, createFoe(room, foe)])),
spiders: new Map(room.spiders.map((spider) => [spider, createSpiderBody(room, spider)])),
blow: null,
};
}
function castOf(rooms, room) {
if (!rooms.has(room)) rooms.set(room, createBodies(room));
const bodies = rooms.get(room);
for (const foe of room.foes) if (!bodies.foes.has(foe)) bodies.foes.set(foe, createFoe(room, foe));
return bodies;
}
const allOf = ({ hero, twin, foes, spiders }) => [hero, twin, ...foes.values(), ...spiders.values()].filter(Boolean);
function createActors() {
const rooms = new WeakMap();
const bodiesOf = (room) => castOf(rooms, room);
return {
bodiesOf,
hear(room, event) {
const bodies = bodiesOf(room);
if (event.type === 'hit') bodies.blow = blowOf(room, event);
for (const body of allOf(bodies)) body.hear(event);
},
step(room, seconds, sight) {
for (const body of allOf(bodiesOf(room))) body.step(seconds, sight);
},
};
}
},
'src/view/room/floor.js': ($out, $need, $part, $here) => {
Object.assign($out, { createFloors });
const { circuitOf } = $need('src/view/circuits.js');
const { COLOURS } = $need('src/view/palette.js');
const { TURN, fill, traceShape } = $need('src/view/room/trace.js');
const FLOOR = { base: '#071c26', alpha: 0.2, glow: 0.5, line: 0.085, padGain: 1.25 };
const FLOW = { alpha: 0.85, width: 0.1, dash: 0.5, gap: 4.6, speed: 5 };
function pathsOf(win, { lines, pads }) {
const line = new win.Path2D();
const pad = new win.Path2D();
for (const points of lines) {
line.moveTo(...points[0]);
for (const point of points.slice(1)) line.lineTo(...point);
}
for (const { x: left, y: top, r: radius } of pads) {
pad.moveTo(left + radius, top);
pad.arc(left, top, radius, 0, TURN);
}
return { line, pad };
}
function drawFlow(ctx, wires, { time, share }) {
ctx.globalAlpha = FLOW.alpha * share;
ctx.strokeStyle = COLOURS.ink;
ctx.lineWidth = FLOW.width;
ctx.setLineDash([FLOW.dash, FLOW.gap]);
ctx.lineDashOffset = -time * FLOW.speed;
ctx.stroke(wires.line);
ctx.setLineDash([]);
}
function paintFloor(ctx, shape, look) {
const { colour, wires, alpha = FLOOR.alpha, glow = FLOOR.glow, flowTime } = look;
traceShape(ctx, shape);
fill(ctx, FLOOR.base);
fill(ctx, colour, alpha);
ctx.save();
ctx.clip();
ctx.strokeStyle = colour;
ctx.fillStyle = colour;
ctx.lineWidth = FLOOR.line;
ctx.lineJoin = 'round';
ctx.globalAlpha = glow;
ctx.stroke(wires.line);
ctx.globalAlpha = glow * FLOOR.padGain;
ctx.fill(wires.pad);
if (flowTime !== null) drawFlow(ctx, wires, { time: flowTime, share: Number(look.flow) });
ctx.restore();
ctx.globalAlpha = 1;
}
function createFloors(kit) {
const cache = new Map();
const clock = { time: 0 };
const wiresOf = (shape, seed) => {
if (!cache.has(seed)) cache.set(seed, pathsOf(kit.win, circuitOf(shape, seed)));
return cache.get(seed);
};
return {
wiresOf,
step(seconds) {
clock.time += seconds;
},
paint(shape, look) {
const flowTime = look.flow && !kit.calm ? look.time ?? clock.time : null;
paintFloor(kit.stage.ctx, shape, { ...look, flowTime });
},
};
}
},
'src/view/input.js': ($out, $need, $part, $here) => {
Object.assign($out, { bindInput });
const KEY_NAMES = {
ArrowLeft: 'left',
ArrowRight: 'right',
ArrowUp: 'up',
ArrowDown: 'down',
' ': 'confirm',
Enter: 'confirm',
Escape: 'map',
m: 'sound',
M: 'sound',
p: 'power',
P: 'power',
};
const REPEATABLE = new Set(['left', 'right', 'up', 'down']);
const CONTROLS = new Set(['BUTTON', 'INPUT', 'A']);
function bindInput({ canvas, win }, handlers) {
canvas.style.touchAction = 'none';
const removers = [
...Object.entries(pointerListeners(canvas, handlers)).map((entry) => listen(canvas, entry)),
listen(win, ['keydown', (event) => pressKey(event, handlers)]),
listen(win, ['pointerdown', () => handlers.keys?.(false)]),
];
return () => removers.forEach((remove) => remove());
}
function listen(node, [type, listener]) {
node.addEventListener(type, listener);
return () => node.removeEventListener(type, listener);
}
function pointerListeners(canvas, handlers) {
const hand = { canvas, ...handlers, held: null };
return {
pointerdown: (event) => press(hand, event),
pointermove: (event) => move(hand, event),
pointerup: (event) => release(hand, event, true),
pointercancel: (event) => release(hand, event, false),
pointerleave: (event) => {
if (event.pointerType === 'mouse') hand.aim(null);
},
contextmenu: (event) => event.preventDefault(),
};
}
function pixelIn(canvas, event) {
const { left, top } = canvas.getBoundingClientRect();
return [event.clientX - left, event.clientY - top];
}
function press(hand, event) {
if (event.pointerType === 'mouse') {
if (event.button === 0) hand.fire(pixelIn(hand.canvas, event));
return;
}
event.preventDefault();
hand.held = event.pointerId;
hand.aim(pixelIn(hand.canvas, event));
}
function move(hand, event) {
if (event.pointerType === 'mouse' || event.pointerId === hand.held) hand.aim(pixelIn(hand.canvas, event));
}
function release(hand, event, fires) {
if (event.pointerId !== hand.held) return;
hand.held = null;
if (fires) hand.fire(pixelIn(hand.canvas, event));
hand.aim(null);
}
function gameKey({ key, target, ctrlKey, altKey, metaKey }) {
if (ctrlKey || altKey || metaKey || !Object.hasOwn(KEY_NAMES, key)) return undefined;
const name = KEY_NAMES[key];
return name === 'confirm' && CONTROLS.has(target?.tagName) ? undefined : name;
}
function pressKey(event, { key, keys }) {
if (!event.ctrlKey && !event.altKey && !event.metaKey) keys?.(true);
const name = gameKey(event);
if (!name) return;
const acts = !event.repeat || REPEATABLE.has(name);
if (acts && key(name) === false) return;
event.preventDefault();
}
},
'src/game/record.js': ($out, $need, $part, $here) => {
Object.assign($out, { openSave, resetSave, isSolved, solvedKeys });
const { mergeRecords } = $need('src/game/record/merge.js');
const { oldSave } = $need('src/game/record/old-saves.js');
const { newRecord, repairRecord } = $need('src/game/record/repair.js');
const RECORD_KEY = 'ho-cut-v2';
function readText(storage, key) {
try {
return storage.getItem(key);
} catch {
return undefined;
}
}
function writeText(storage, text) {
try {
storage.setItem(RECORD_KEY, text);
return true;
} catch {
return false;
}
}
function parsedJson(text) {
try {
return JSON.parse(text);
} catch {
return null;
}
}
const recordIn = (text) => repairRecord(parsedJson(text));
function takenIn(record, stored, base) {
const isNewSave = stored.mix > 0 && stored.mix !== base.mix;
return isNewSave ? stored : mergeRecords(record, stored, base);
}
function createWriter(storage, record, last) {
return () => {
const text = readText(storage, RECORD_KEY);
const isFromOtherTab = Boolean(text) && text !== last;
if (isFromOtherTab) Object.assign(record, takenIn(record, recordIn(text), recordIn(last)));
const next = JSON.stringify(record);
if (text !== undefined) last = writeText(storage, next) ? next : text;
return isFromOtherTab;
};
}
function openSave(storage, mix = 0) {
const text = readText(storage, RECORD_KEY);
const older = text === null ? oldSave((key) => parsedJson(readText(storage, key))) : null;
const record = older ? repairRecord(older) : recordIn(text);
const isMixed = record.mix > 0;
record.mix ||= mix;
const write = createWriter(storage, record, text);
if (text === null || (!isMixed && parsedJson(text))) write();
return { record, isReturning: Boolean(text || older), write };
}
function resetSave(storage, { audible, mix }) {
const before = recordIn(readText(storage, RECORD_KEY)).mix;
const record = { ...newRecord(), audible, mix: mix === before ? mix + 1 : mix };
writeText(storage, JSON.stringify(record));
return { record, write: createWriter(storage, record, readText(storage, RECORD_KEY)) };
}
function isSolved(record, key) {
return Object.hasOwn(record.locks, key) && record.locks[key].clears > 0;
}
function solvedKeys(record) {
return Object.keys(record.locks).filter((key) => isSolved(record, key));
}
Object.assign($out, { newRecord, RECORD_KEY });
},
'src/game/record/repair.js': ($out, $need, $part, $here) => {
Object.assign($out, { newRecord, repairRecord });
const { ECHOES } = $need('src/core/families.js');
const { GATED, poolOf } = $need('src/core/gate.js');
const { wonPowers } = $need('src/core/growth.js');
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { RUNG } = $need('src/core/skill.js');
const { countOf, isObject, isText, keptEntries, listOf } = $need('src/game/record/values.js');
const LOCKS = new Set(ROOMS.map(({ id }) => id));
const PROBLEMS = new Set([...LOCKS, ...ECHOES]);
const DOORS = new Set([...LOCKS, KERNEL.id]);
function newRecord() {
return { version: 2, mix: 0, locks: {}, cleared: {}, told: [], audible: null, ended: false, looks: {}, open: {}, tests: {}, echo: null, worn: null };
}
const planOf = ({ plan }) => (typeof plan === 'boolean' ? plan : null);
function repairLook(value) {
if (!isObject(value)) return null;
return {
n: countOf(value.n),
rung: Math.min(RUNG.allLines, Math.max(RUNG.oneLine, countOf(value.rung))),
plan: planOf(value),
tries: countOf(value.tries),
help: countOf(value.help),
};
}
function repairLock(value) {
const clears = countOf(value?.clears);
return clears > 0 ? { clears, best: repairLook(value.best) } : null;
}
function repairPlates(value) {
if (!Array.isArray(value?.slots)) return null;
return {
slots: value.slots.map((text) => (isText(text) ? text : null)),
fixed: listOf(value.fixed).filter(Number.isInteger),
struck: listOf(value.struck).filter(isText),
};
}
function newerParts({ missLooks, passedAt }) {
const known = listOf(missLooks).filter((miss) => PROBLEMS.has(miss?.problem))
.map((miss) => ({ problem: miss.problem, plan: planOf(miss), n: countOf(miss.n) }));
return { ...(known.length > 0 ? { missLooks: known } : {}), ...(countOf(passedAt) > 0 ? { passedAt: countOf(passedAt) } : {}) };
}
function repairTest(value) {
if (!PROBLEMS.has(value?.problem)) return null;
return {
problem: value.problem, misses: countOf(value.misses), owes: value.owes === true,
plan: planOf(value), tries: countOf(value.tries), isPassed: value.isPassed === true, ...newerParts(value),
};
}
const isOwnTest = ([id, { problem }]) => poolOf(id).includes(problem);
function repairRecord(data) {
const stored = isObject(data) ? data : {};
const looks = keptEntries(stored.looks, PROBLEMS, repairLook);
const isWaiting = ECHOES.includes(stored.echo) && !looks[stored.echo]?.n;
const locks = keptEntries(stored.locks, LOCKS, repairLock);
const tests = Object.fromEntries(Object.entries(keptEntries(stored.tests, GATED, repairTest)).filter(isOwnTest));
return {
...newRecord(),
mix: countOf(stored.mix),
locks,
worn: wonPowers({ locks }).includes(stored.worn) ? stored.worn : null,
cleared: keptEntries(stored.cleared, DOORS, (value) => (value === true ? true : null)),
told: listOf(stored.told).filter(isText),
audible: typeof stored.audible === 'boolean' ? stored.audible : null,
ended: stored.ended === true || Boolean(tests[KERNEL.id]?.isPassed),
looks,
open: keptEntries(stored.open, new Set([...PROBLEMS, KERNEL.id]), repairPlates),
tests,
echo: isWaiting ? stored.echo : null,
};
}
},
'src/game/record/values.js': ($out, $need, $part, $here) => {
Object.assign($out, { keptEntries });
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === 'string';
const listOf = (value) => (Array.isArray(value) ? value : []);
const countOf = (value) => (Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
function keptEntries(raw, keys, repair) {
const entries = Object.entries(isObject(raw) ? raw : {})
.filter(([key]) => keys.has(key))
.map(([key, value]) => [key, repair(value)])
.filter(([, value]) => value !== null);
return Object.fromEntries(entries);
}
Object.assign($out, { isObject, isText, listOf, countOf });
},
'src/core/skill.js': ($out, $need, $part, $here) => {
Object.assign($out, { starsOf, lookOfLock, rungNow });
const { ROOMS } = $need('src/core/levels.js');
const RUNG = { oneLine: 1, hardLines: 2, allLines: 3 };
const newLook = (rung) => ({ n: 0, rung, plan: null, tries: 0, help: 0 });
const NO_STARS = { plan: false, breach: false, lines: false };
const isFirstBreach = ({ tries, help }) => tries === 1 && help === 0;
function starsOf(look) {
if (!look) return NO_STARS;
return { plan: look.plan === true, breach: isFirstBreach(look), lines: look.rung === RUNG.allLines && look.help === 0 };
}
const countStars = (look) => Object.values(starsOf(look)).filter(Boolean).length;
const betterLook = (held, next) => (countStars(next) >= countStars(held) ? next : held);
const FIRST_SECTOR = new Set(ROOMS.filter(({ sector }) => sector === 0).map(({ id }) => id));
const SLOW_STEP = 1 / 2;
function nextLevel(level, { id, look }) {
if (look.help > 0) return Math.max(RUNG.oneLine, Math.floor(level) - 1);
if (!isFirstBreach(look)) return level;
return Math.min(RUNG.allLines, level + (FIRST_SECTOR.has(id) ? SLOW_STEP : 1));
}
const LOCKS = new Set(ROOMS.map(({ id }) => id));
const isBorrowed = (id, problem) => problem !== id && LOCKS.has(problem);
function lookOfLock({ looks, tests = {} }, id) {
const problem = tests[id]?.problem ?? id;
return looks[isBorrowed(id, problem) ? id : problem];
}
function rungNow(record) {
const solved = Object.keys(record.locks).map((id) => ({ id, look: lookOfLock(record, id) }));
const closed = solved.filter(({ look }) => look?.n > 0)
.sort((one, two) => one.look.n - two.look.n);
const start = solved.every(({ look }) => look) ? RUNG.oneLine : RUNG.hardLines;
return Math.floor(closed.reduce(nextLevel, start));
}
Object.assign($out, { RUNG, newLook, countStars, betterLook, isBorrowed });
},
'src/core/growth.js': ($out, $need, $part, $here) => {
Object.assign($out, { wornPower, nextPower });
const { ROOMS } = $need('src/core/levels.js');
const { POWER_NAMES } = $need('src/core/room/powers.js');
const BOSS_ROOMS = ROOMS.filter(({ boss }) => boss).map(({ id }) => id);
const giftOf = (id) => POWER_NAMES[BOSS_ROOMS.indexOf(id)];
const wonPowers = ({ locks }) => BOSS_ROOMS.filter((id) => locks[id]?.clears > 0).map(giftOf);
function wornPower(record) {
const won = wonPowers(record);
return won.includes(record.worn) ? record.worn : won.at(-1) ?? null;
}
const growthOf = (record) => ({ won: wonPowers(record).length, worn: wornPower(record) });
function nextPower(record) {
const won = wonPowers(record);
return won[(won.indexOf(wornPower(record)) + 1) % won.length];
}
Object.assign($out, { giftOf, wonPowers, growthOf });
},
'src/core/gate.js': ($out, $need, $part, $here) => {
Object.assign($out, { poolOf, testNow, practised, practiceProblem });
const { FAMILIES, MEDIUM_LOCKS, RESERVED_ECHOES, TEST_ECHOES } = $need('src/core/families.js');
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { hashText, seeded } = $need('src/core/random.js');
const { RUNG } = $need('src/core/skill.js');
const GATE = { breaches: 3, testRung: RUNG.allLines, practiceRung: RUNG.hardLines };
const GATED = new Set([...ROOMS.filter(({ boss }) => boss).map(({ id }) => id), KERNEL.id]);
const isGated = (id) => GATED.has(id);
const finalWaits = ({ ended, tests }) => !ended && !tests[KERNEL.id]?.isPassed;
const hasLock = (record, { id, kernel }) => (kernel ? finalWaits(record) : !Object.hasOwn(record.locks, id));
const newTest = (problem) => ({ problem, misses: 0, owes: false, plan: null, tries: 0, isPassed: false });
const isUsedUp = ({ plan, tries }) => plan === false || tries >= GATE.breaches;
const lastPlace = ({ looks }) => Math.max(0, ...Object.values(looks).map(({ n }) => n));
const familyOf = (problem) => FAMILIES.find(({ locks, echoes }) => locks.includes(problem) || echoes.includes(problem));
const newestMisses = (missLooks) => FAMILIES
.map((family) => missLooks.filter(({ problem }) => familyOf(problem) === family).sort((one, two) => one.n - two.n).at(-1)).filter(Boolean);
const missed = (record, test) => ({
...test, misses: test.misses + 1, owes: true, plan: null, tries: 0,
missLooks: newestMisses([...(test.missLooks ?? []), { problem: test.problem, plan: test.plan, n: lastPlace(record) }]),
});
const breachesLeft = ({ tries }) => Math.max(0, GATE.breaches - tries);
const drawOf = ({ mix }, ...parts) => seeded(hashText([...parts, mix].join(':')))();
const pick = (items, draw) => items[Math.floor(draw * items.length)];
const mediumLocksOf = ({ locks }) => locks.filter((lock) => MEDIUM_LOCKS.includes(lock));
function poolOf(id) {
if (id === KERNEL.id) return TEST_ECHOES;
const family = familyOf(id);
return [id, ...family.echoes.filter((echo) => TEST_ECHOES.includes(echo)), ...mediumLocksOf(family)];
}
const NO_TEST = ['lc167'];
const isReserved = (problem) => RESERVED_ECHOES.includes(problem);
const isSolved = ({ locks }, id) => Object.hasOwn(locks, id);
const isClosed = ({ looks }, problem) => looks[problem]?.n > 0;
const isFresh = ({ looks, echo }, problem) => !looks[problem] && problem !== echo;
function missedTopicGroups({ looks }, pool, missedProblem) {
const own = pool.filter((one) => one !== missedProblem && familyOf(one) === familyOf(missedProblem));
const solved = own.filter((one) => isClosed({ looks }, one)).sort((one, two) => looks[one].n - looks[two].n);
return [own.filter((one) => !looks[one]), solved.slice(0, 1), own];
}
function lastLockGroups(record, missedProblem) {
const pool = TEST_ECHOES.filter((one) => !isReserved(one) || isClosed(record, one));
if (missedProblem) return missedTopicGroups(record, pool, missedProblem);
const [fresh, closed] = [isFresh, isClosed].map((test) => pool.filter((one) => test(record, one)));
return [fresh, closed, pool];
}
function bossGroups(record, id) {
const family = familyOf(id);
const own = [id, ...family.echoes].filter((one) => !isReserved(one) && !isClosed(record, one) && one !== record.echo);
const lent = mediumLocksOf(family).filter((lock) => !NO_TEST.includes(lock));
return [own.filter((one) => isFresh(record, one)), own, lent.filter((lock) => isSolved(record, lock)), lent];
}
function otherProblem(record, id, { misses, problem }) {
const groups = id === KERNEL.id ? lastLockGroups(record, problem) : bossGroups(record, id);
const others = groups.map((group) => group.filter((one) => one !== problem));
return pick(others.find(({ length }) => length > 0), drawOf(record, id, misses));
}
const firstProblem = (record, id) => (id === KERNEL.id ? otherProblem(record, id, { misses: 0, problem: null }) : id);
function testNow(record, id) {
const held = record.tests[id];
if (!held) return newTest(firstProblem(record, id));
return isUsedUp(held) ? missed(record, held) : held;
}
function practised(record, id) {
const held = record.tests[id];
if (!held?.owes) return held;
const { missLooks = [{ problem: held.problem, plan: null, n: lastPlace(record) }] } = held;
return { ...held, owes: false, problem: otherProblem(record, id, held), missLooks };
}
function practiceProblem(record, id, test) {
const { problem, misses } = test;
const next = otherProblem(record, id, test);
const others = familyOf(problem).locks.filter((lock) => !GATED.has(lock) && lock !== next && lock !== problem).reverse();
const solved = others.filter((lock) => isSolved(record, lock));
const pool = (solved.length > 0 ? solved : others).slice(0, 2);
return pool[Math.max(0, misses - 1) % pool.length];
}
const isOfBoss = ({ tests = {} }, problem) => (
Object.entries(tests).some(([id, test]) => id !== KERNEL.id && test.problem === problem));
Object.assign($out, { GATE, GATED, isGated, finalWaits, hasLock, lastPlace, newestMisses, missed, breachesLeft, isOfBoss });
},
'src/core/families.js': ($out, $need, $part, $here) => {
const { ROOMS } = $need('src/core/levels.js');
const PATTERNS = [
{ id: 'hash', name: 'HASHING', meaning: 'Count values, or look one up.', echoes: ['lc205', 'lc560', 'lc525'] },
{ id: 'two-pointers', name: 'TWO POINTERS', meaning: 'Two places. Each moves only one way.', echoes: ['lc283', 'lc75', 'lc881'] },
{ id: 'stack', name: 'STACK', meaning: 'The last one in goes out first.', echoes: ['lc1047', 'lc901', 'lc735'] },
{ id: 'binary-search', name: 'BINARY SEARCH', meaning: 'Cut the range in half each time.', echoes: ['lc69', 'lc34', 'lc1011'] },
{ id: 'window', name: 'SLIDING WINDOW', meaning: 'A stretch. Both ends move forward.', echoes: ['lc1456', 'lc1052', 'lc209'] },
];
const locksOf = (sector) => ROOMS.filter((room) => room.sector === sector).map(({ id }) => id);
const FAMILIES = PATTERNS.map((pattern, sector) => ({ ...pattern, locks: locksOf(sector) }));
const ECHOES = FAMILIES.flatMap(({ echoes }) => echoes);
const EASY_ECHOES = ['lc205', 'lc283', 'lc1047', 'lc69'];
const TEST_ECHOES = ECHOES.filter((id) => !EASY_ECHOES.includes(id));
const RESERVED_ECHOES = FAMILIES.map(({ echoes: [first] }) => first);
const MEDIUM_LOCKS = ['lc128', 'lc167', 'lc11', 'lc739', 'lc74', 'lc153', 'lc3', 'lc424'];
Object.assign($out, { FAMILIES, ECHOES, TEST_ECHOES, RESERVED_ECHOES, MEDIUM_LOCKS });
},
'src/game/record/old-saves.js': ($out, $need, $part, $here) => {
Object.assign($out, { oldSave });
const { rungNow } = $need('src/core/skill.js');
const { repairRecord } = $need('src/game/record/repair.js');
const { countOf, isObject } = $need('src/game/record/values.js');
const LAST_KEY = 'ho-cut-v1';
const GRID_KEY = 'ho-grid-v1';
const ONELINER_KEY = 'ho-oneliner-v1';
const OLD_VERSION = 1;
const NEVER_SOLVED = -1;
function fromLast(data) {
const { locks, cleared } = repairRecord(data);
const rung = rungNow({ locks, looks: {} });
const seen = Object.keys({ ...cleared, ...data.pending }).filter((id) => !locks[id]);
return { ...data, looks: Object.fromEntries(seen.map((id) => [id, { rung }])) };
}
function gridLocks(data) {
return Object.entries(data?.locks ?? {})
.filter(([, lock]) => isObject(lock))
.map(([key, lock]) => [key, { clears: Math.max(1, countOf(lock.clears)) }]);
}
function onelinerLocks(data) {
return Object.entries(data?.profile?.problems ?? {})
.filter(([, problem]) => Number.isFinite(problem?.solvedSeq) && problem.solvedSeq !== NEVER_SOLVED)
.map(([key]) => [key, { clears: 1 }]);
}
function oldSave(read) {
const [last, grid, oneliner] = [LAST_KEY, GRID_KEY, ONELINER_KEY].map(read).map((data) => (data?.version === OLD_VERSION ? data : null));
if (last) return fromLast(last);
const locks = Object.fromEntries([...onelinerLocks(oneliner), ...gridLocks(grid)]);
return Object.keys(locks).length ? { locks } : null;
}
},
'src/game/record/merge.js': ($out, $need, $part, $here) => {
Object.assign($out, { worseTest, mergeRecords });
const { newestMisses } = $need('src/core/gate.js');
const { betterLook } = $need('src/core/skill.js');
const PLANS = [false, true, null];
function soundChoice(held, stored, base) {
const isNewer = held === base && stored !== null;
return isNewer ? stored : held ?? stored;
}
const kept = (entries, test) => Object.fromEntries(Object.entries(entries).filter(([id]) => test(id)));
const added = (one, other, base = 0) => one + other - base;
function joined({ held, stored, base }, join) {
const both = Object.keys(held).filter((id) => stored[id]).map((id) => [id, join(held[id], stored[id], base[id])]);
return { ...stored, ...held, ...Object.fromEntries(both) };
}
function joinLocks(one, other, base) {
return { clears: added(one.clears, other.clears, base?.clears), best: betterLook(other.best, one.best) };
}
const worsePlan = (one, other) => PLANS.find((plan) => one.plan === plan || other.plan === plan);
const worseLook = (held, next) => ({
...next,
rung: Math.min(held.rung, next.rung),
plan: worsePlan(held, next),
tries: Math.max(held.tries, next.tries),
help: Math.max(held.help, next.help),
});
function joinLooks(one, other, base) {
if (one.n || other.n) return one.n ? one : other;
return {
n: 0,
rung: Math.min(one.rung, other.rung),
plan: worsePlan(one, other),
tries: added(one.tries, other.tries, base?.tries),
help: added(one.help, other.help, base?.help),
};
}
const isSameTry = (one, other) => ['problem', 'misses', 'owes'].every((name) => one[name] === other[name]);
function laterTest(one, other) {
if (one.isPassed !== other.isPassed) return one.isPassed ? one : other;
if (one.misses !== other.misses) return one.misses > other.misses ? one : other;
return other.owes || one.owes === other.owes ? one : other;
}
function joinTests(one, other, base) {
if (one.isPassed || other.isPassed || !isSameTry(one, other)) return laterTest(one, other);
const before = base && isSameTry(one, base) ? base.tries : 0;
return { ...one, plan: worsePlan(one, other), tries: added(one.tries, other.tries, before) };
}
function worseTest(held, next) {
if (!held || !isSameTry(held, next)) return held ? laterTest(next, held) : next;
return { ...held, plan: worsePlan(held, next), tries: Math.max(held.tries, next.tries) };
}
const withMisses = (tests, tabs) => Object.fromEntries(Object.entries(tests).map(([id, test]) => {
const missLooks = newestMisses(tabs.flatMap((tab) => tab[id]?.missLooks ?? []));
return [id, missLooks.length > 0 ? { ...test, missLooks } : test];
}));
function mergeRecords(held, stored, base) {
const part = (name) => ({ held: held[name], stored: stored[name], base: base[name] });
const locks = joined(part('locks'), joinLocks);
const looks = joined(part('looks'), joinLooks);
const tests = joined(part('tests'), joinTests);
const isUnsolved = (id) => !looks[id]?.n;
const linesOf = (one, other) => kept(one.open, (id) => !tests[id] || (!tests[id].isPassed && tests[id] !== other.tests[id]));
return {
...held, locks, looks, tests: withMisses(tests, [held.tests, stored.tests]),
cleared: kept({ ...stored.cleared, ...held.cleared }, (id) => !locks[id]),
open: kept({ ...linesOf(stored, held), ...linesOf(held, stored) }, isUnsolved),
told: [...new Set([...held.told, ...stored.told])],
ended: held.ended || stored.ended,
audible: soundChoice(held.audible, stored.audible, base.audible),
echo: [held.echo, stored.echo].find((id) => id && isUnsolved(id)) ?? null,
};
}
Object.assign($out, { worseLook });
},
'src/game/game.js': ($out, $need, $part, $here) => {
Object.assign($out, { createGame });
const { BOARD_FRAME } = $need('src/core/board.js');
const { roomById } = $need('src/core/levels.js');
const { aimAt, refreshAim, turnAim } = $need('src/game/flow/aim.js');
const { confirmBoard, pressAhead, pressBoard, turnBoard } = $need('src/game/flow/board-input.js');
const { frameOfRoom, newBoard, recordChanged, stepBoard, syncBoard } = $need('src/game/flow/board-state.js');
const { openResult, skipEnding, stepEnding } = $need('src/game/flow/ending.js');
const { spotTarget, stepFlight } = $need('src/game/flow/flights.js');
const { goOn } = $need('src/game/flow/goals.js');
const { bannerOf, callOf, ghostOf, hintOf, labelsOf, legendOf } = $need('src/game/flow/hints.js');
const { growLayers, liveLayer } = $need('src/game/flow/layers.js');
const { leaveLock } = $need('src/game/flow/leave.js');
const { callEcho, endPractice, keepWork, openEcho, openLock, openSkill, solveLock } = $need('src/game/flow/lock.js');
const { FIRST_ROOM } = $need('src/game/flow/numbers.js');
const { bringOldGifts, buttonPower, growthOnMap, pressPower, stepGift } = $need('src/game/flow/powers.js');
const { confirmRoom, dressLate, enterRoom, leaveByMap, pressRoom, restartRoom, stepRun } = $need('src/game/flow/room-run.js');
const { giveTip } = $need('src/game/flow/tips.js');
const PRESS = { room: pressRoom, board: pressBoard, flight: pressAhead, ending: skipEnding };
const TURN = { room: turnAim, board: turnBoard };
const CONFIRM = { room: confirmRoom, board: confirmBoard, ending: skipEnding };
const TO_BOARD = { room: leaveByMap, ending: openResult };
const STEP = { flight: stepFlight, room: stepRun, ending: stepEnding };
function newState(record) {
return {
mode: 'board', record, board: newBoard(record),
run: null, flight: null, lock: null, aim: null, ending: null,
hasPlayed: false,
get isAudible() { return this.record.audible ?? this.hasPlayed; },
get newcomer() { return this.board.solved.length === 0; },
get inputFrame() { return this.mode === 'room' ? liveLayer(this.run).frame : BOARD_FRAME; },
get hint() { return hintOf(this); },
get call() { return callOf(this); },
get labels() { return labelsOf(this); },
get banner() { return bannerOf(this); },
get ghost() { return ghostOf(this); },
get legend() { return legendOf(this); },
get power() { return buttonPower(this); },
get growth() { return growthOnMap(this); },
};
}
function beginNew(flow) {
const room = roomById(FIRST_ROOM);
if (!flow.state.record.cleared[FIRST_ROOM]) {
enterRoom(flow, room, null);
return;
}
flow.lockSpot = spotTarget(frameOfRoom(room), [0, 0]);
openLock(flow, FIRST_ROOM);
}
function begin(flow) {
const { state } = flow;
if (state.newcomer) {
beginNew(flow);
return;
}
if (callEcho(state.record)) recordChanged(flow);
bringOldGifts(flow);
giveTip(flow, null);
}
function update(flow, seconds) {
const { state } = flow;
stepBoard(state.board, seconds, Boolean(state.flight));
growLayers(state.run, seconds);
STEP[state.mode]?.(flow, seconds);
goOn(flow, seconds);
stepGift(flow);
refreshAim(state);
}
function startSound(flow) {
const { state } = flow;
if (state.mode !== 'room' || state.hasPlayed) return;
state.hasPlayed = true;
if (state.record.audible === null) flow.send('sound', { on: true });
}
function act(flow, actions, point) {
startSound(flow);
actions[flow.state.mode]?.(flow, point);
refreshAim(flow.state);
}
function setSound(flow, on) {
flow.state.record.audible = on;
flow.send('sound', { on });
recordChanged(flow);
}
function newFlow({ record, calm = false }) {
const events = [];
const send = (type, fields) => events.push({ type, ...fields });
const way = { arrive: null, lockSpot: null, outcome: null, goal: null, left: new Map(), losses: 0 };
return { state: newState(record), calm, events, send, ...way };
}
const lockCalls = (flow) => ({
openEcho: () => openEcho(flow),
openSkill: () => openSkill(flow),
keepWork: (work) => keepWork(flow, work),
lockSolved: (work) => solveLock(flow, work),
practised: () => endPractice(flow),
lockLeft: (goal) => leaveLock(flow, goal),
});
function createGame(setup) {
const flow = newFlow(setup);
begin(flow);
return {
state: flow.state,
update: (seconds) => update(flow, seconds),
press: (point) => act(flow, PRESS, point),
aim: (point) => aimAt(flow.state, point),
turn: (way) => TURN[flow.state.mode]?.(flow, way),
confirm: () => act(flow, CONFIRM),
toBoard: () => TO_BOARD[flow.state.mode]?.(flow),
setSound: (on) => setSound(flow, on),
pressPower: () => pressPower(flow),
dress: () => dressLate(flow),
restart: () => restartRoom(flow),
...lockCalls(flow),
refresh: () => syncBoard(flow.state),
takeEvents: () => flow.events.splice(0),
};
}
},
'src/game/flow/tips.js': ($out, $need, $part, $here) => {
Object.assign($out, { giveTip });
const { wonPowers } = $need('src/core/growth.js');
const { countStars } = $need('src/core/skill.js');
const { recordChanged } = $need('src/game/flow/board-state.js');
const { newsOf } = $need('src/game/flow/hints.js');
const ALL_STARS = 3;
const KEYS = { echo: 'tip:echo', powers: 'tip:powers', stars: 'tip:stars' };
const missesStars = ({ locks }, earned) => Boolean(earned) && countStars(locks[earned.id].best) < ALL_STARS;
function giveTip(flow, earned) {
const { state } = flow;
const { board, record } = state;
if (newsOf(state) || board.gift || board.next !== null) return;
const fits = {
echo: board.echo === 'new',
powers: state.power !== null && wonPowers(record).length > 1,
stars: missesStars(record, earned),
};
const tip = Object.keys(KEYS).find((name) => fits[name] && !record.told.includes(KEYS[name]));
if (!tip) return;
board.tip = tip;
record.told.push(KEYS[tip]);
recordChanged(flow);
}
},
'src/game/flow/hints.js': ($out, $need, $part, $here) => {
Object.assign($out, { newsOf, callOf, bannerOf, stepHelp });
const { ENDING } = $need('src/core/ending.js');
const { giftOf } = $need('src/core/growth.js');
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { callFrom } = $need('src/game/flow/call.js');
const { stepGhost } = $need('src/game/flow/ghost.js');
const { liveLayer } = $need('src/game/flow/layers.js');
const { lessonNow } = $need('src/game/flow/lessons.js');
const { stepNote } = $need('src/game/flow/notes.js');
const { FEW_LOCKS, FIRST_ROOM } = $need('src/game/flow/numbers.js');
const WORDS = {
tap: 'TAP TO CUT THE DARK',
squeeze: 'SQUEEZE IT UNTIL IT BURSTS',
goal: 'FILL EACH RING TO BURST THE GHOSTS',
colours: 'FILL ONE RING OF EACH COLOUR',
lock: 'NOW OPEN ITS LOCK',
prize: 'ITS LOCK HOLDS A POWER',
refused: 'LOCKED. OPEN THE ROOM BESIDE IT FIRST.',
allRooms: 'LOCKED. OPEN ALL 24 ROOMS FIRST.',
kernel: 'THE KERNEL IS OPEN',
lastLock: 'THE LAST LOCK WAITS',
glow: 'TAP A GLOWING ROOM',
free: 'THE GHOSTS ARE FREE',
};
const TIPS = {
stars: 'EACH LOCK HAS THREE STARS\nTAP A SOLVED ROOM TO EARN THEM',
echo: 'AN ECHO WAITS\nOLD PATTERN, NEW PROBLEM',
powers: 'YOU WEAR ONE POWER AT A TIME\nTAP ITS NAME TO CHANGE IT',
};
const LABELS = { boss: 'BOSS', closed: 'LOCKED', stars: 'STARS', kernel: 'OPENS LAST' };
const TITLE_GONE = 0.3;
const inFirstLayer = (run) => run.id === FIRST_ROOM && liveLayer(run).index === 0;
const isNew = (board) => board.solved.length < FEW_LOCKS;
const labelsOf = ({ board }) => (isNew(board) ? LABELS : null);
function goalOf({ foes, twist }) {
if (twist.goal) return twist.goal;
return foes.some(({ key }) => key !== undefined) ? WORDS.colours : WORDS.goal;
}
function lockComes({ board, run }) {
if (!run?.locked || board.solved.includes(run.id)) return false;
const { last, room } = liveLayer(run);
return last && room.over === 'won';
}
function lockWords(state) {
if (!lockComes(state)) return null;
if (giftOf(state.run.id)) return WORDS.prize;
return isNew(state.board) ? WORDS.lock : null;
}
const wordsOver = (layer) => layer.note?.words ?? lessonNow(layer);
const isTaught = (layer, newcomer) => Boolean(newcomer ? wordsOver(layer) : layer.room.twist.goal && lessonNow(layer));
function roomHint(state) {
const { newcomer, board, run } = state;
const toLock = lockWords(state);
if (toLock) return toLock;
const layer = liveLayer(run);
if (run.replay || !isNew(board) || layer.room.over === 'won' || isTaught(layer, newcomer)) return null;
if (!newcomer || !inFirstLayer(run)) return goalOf(layer.room);
return run.cuts ? WORDS.squeeze : WORDS.tap;
}
function echoWords({ family, stars }) {
return `ECHO SOLVED\n${family}: ${['NO STAR', '1 STAR'][stars] ?? `${stars} STARS`} IN SKILL`;
}
function newsOf({ board, record }) {
if (board.refused) return board.refused.room === KERNEL.id ? WORDS.allRooms : WORDS.refused;
if (board.echoSolved) return echoWords(board.echoSolved);
if (board.solved.length === ROOMS.length && !record.ended) return board.pending.includes(KERNEL.id) ? WORDS.lastLock : WORDS.kernel;
return isNew(board) ? WORDS.glow : null;
}
function callOf(state) {
const { mode, board } = state;
return mode !== 'board' || newsOf(state) || board.tip ? null : callFrom(board);
}
const boardHint = (state) => callOf(state)?.words ?? newsOf(state) ?? TIPS[state.board.tip] ?? null;
const HINTS = {
room: roomHint,
board: boardHint,
flight: (state) => (state.flight.kind === 'lock' ? lockWords(state) : null),
lock: (state) => (state.lock.kind === 'lock' ? lockWords(state) : null),
ending: ({ ending }) => (ending.elapsed >= ENDING.free && ending.elapsed < ENDING.shine ? WORDS.free : null),
};
const hintOf = (state) => HINTS[state.mode]?.(state) ?? null;
const ghostOf = ({ mode, run }) => (mode === 'room' ? liveLayer(run).ghost?.target ?? null : null);
const legendOf = ({ mode, newcomer, run }) => (
mode === 'room' && newcomer && inFirstLayer(run) && liveLayer(run).cutFor >= TITLE_GONE
);
function bannerOf({ mode, run }) {
if (mode !== 'room') return null;
return wordsOver(liveLayer(run));
}
function stepHelp(run, seconds) {
const layer = liveLayer(run);
if (!stepNote(layer, seconds)) layer.taught += seconds;
if (run.cuts) layer.cutFor = (layer.cutFor ?? 0) + seconds;
if (inFirstLayer(run)) stepGhost(layer);
}
Object.assign($out, { isNew, labelsOf, hintOf, ghostOf, legendOf });
},
'src/game/flow/numbers.js': ($out, $need, $part, $here) => {
const FIRST_ROOM = 'lc217';
const FLIGHT_SECONDS = { dive: 0.72, deeper: 0.64, lock: 0.52, out: 1.25 };
const PASS_SECONDS = 0.25;
const CALM_FLIGHT = 0.24;
const NEST = 0.13;
const GROW = 0.3;
const PAUSE = { won: 0.62, lost: 1 };
const EARLY_PRESS = 0.3;
const RESTART_PRESS = 0.35;
const PADLOCK_RISE = 1.15;
const CANCEL_RADIUS = 0.95;
const EASE = { step: 0.08, floor: 0.7 };
const NEXT_PLACE = 1.5;
const POWER_SECONDS = { told: 4, card: 9 };
const GIFT_WAIT = { padlock: 0.7, place: 2.2, start: 1.5 };
const GIFT_SEEN = 0.85;
const SETTLED = 9;
const REFUSED_SECONDS = 2.5;
const WAVE_SECONDS = 1.6;
const NOTE_SECONDS = 2.4;
const LESSON_SECONDS = 5;
const GHOST_IDLE = 3;
const GHOST_LINE = { goals: 24, clear: 1.6, held: 0.9, reach: 0.7 };
const LEAD = { hits: 2, reach: 1.2, slack: 0.1 };
const FEW_LOCKS = 3;
const KEY_DEGREES = 6;
const HALF_TURN = 180;
const KEY_AIM = { turn: (KEY_DEGREES * Math.PI) / HALF_TURN, reach: 5 };
const KEY_VIEW = { wide: 1.5, aside: 2 };
const ENDING_PRESS = 0.4;
Object.assign($out, { FIRST_ROOM, FLIGHT_SECONDS, PASS_SECONDS, CALM_FLIGHT, NEST, GROW, PAUSE, EARLY_PRESS, RESTART_PRESS, PADLOCK_RISE, CANCEL_RADIUS, EASE, NEXT_PLACE, POWER_SECONDS, GIFT_WAIT, GIFT_SEEN, SETTLED, REFUSED_SECONDS, WAVE_SECONDS, NOTE_SECONDS, LESSON_SECONDS, GHOST_IDLE, GHOST_LINE, LEAD, FEW_LOCKS, KEY_AIM, KEY_VIEW, ENDING_PRESS });
},
'src/game/flow/notes.js': ($out, $need, $part, $here) => {
Object.assign($out, { noteLead, noteHit, notePower, dropCutNote, noteCut, stepNote });
const { SECTORS } = $need('src/core/levels.js');
const { POWER_NAMES, powerOf } = $need('src/core/room/powers.js');
const { retireRule, teachesTwist } = $need('src/game/flow/lessons.js');
const { NOTE_SECONDS, POWER_SECONDS } = $need('src/game/flow/numbers.js');
const BLOWS = {
foe: { hero: 'YOU HIT A GHOST', twin: 'YOUR TWIN HIT A GHOST' },
boss: { hero: 'YOU HIT THE BOSS', twin: 'YOUR TWIN HIT THE BOSS' },
strike: { hero: 'THE BOSS STRUCK YOU', twin: 'THE BOSS STRUCK YOUR TWIN' },
spider: { hero: 'THE SPIDER BIT YOU' },
};
const ADVICE = { strike: ' LEAVE THE RED GROUND.' };
const CUTS = {
split: { title: 'GHOSTS ON BOTH SIDES', line: 'NOTHING IS CUT OFF. THEIR RINGS FILL.', colour: 'ink' },
idle: { title: 'NOTHING TO CUT THERE', line: 'CUT ACROSS THE DARK PART', colour: 'ink' },
};
function say(layer, note) {
retireRule(layer);
layer.note = { left: NOTE_SECONDS, ...note };
}
function livesLeft(hearts, advice) {
if (!hearts) return 'NO LIVES LEFT. START AGAIN.';
const lives = hearts === 1 ? '1 LIFE LEFT' : `${hearts} LIVES LEFT`;
return advice ? `${lives}.${advice}` : lives;
}
const powerColour = (name) => SECTORS[POWER_NAMES.indexOf(name)].colour;
const struckWords = ({ room }, { by, who }) => (
{ title: BLOWS[by][who], line: livesLeft(room.hearts, ADVICE[by]), colour: 'red' }
);
const savedWords = ({ spec: { power } }) => (
{ title: `${powerOf(power).words.title}: NO LIFE LOST`, line: 'THE NEXT HIT COSTS A LIFE', colour: powerColour(power) }
);
const freeWords = (_, { by, who }) => ({ title: BLOWS[by][who], line: 'TAP BESIDE IT. THE LINE SHOWS WHERE.', colour: 'ink' });
const LEAD_WORDS = { title: 'BESIDE THE GHOST, LIKE THIS', line: 'EACH CUT TAKES GROUND FROM IT', colour: 'ink' };
function noteLead(layer) {
say(layer, { words: LEAD_WORDS });
}
function wordsAbout(blow) {
if (blow.free) return freeWords;
return blow.saved ? savedWords : struckWords;
}
function noteHit(layer, blow) {
say(layer, { words: wordsAbout(blow)(layer, blow) });
}
const usedWords = ({ title }) => ({ title: `${title} IS USED UP`, line: 'ONE USE IN EACH LAYER' });
function notePower(layer, name) {
const { words } = powerOf(name);
const now = layer.room.charge > 0 ? words : usedWords(words);
say(layer, { left: POWER_SECONDS.told, words: { ...now, colour: powerColour(name) } });
}
function dropCutNote(layer) {
if (layer.note?.aboutCut) layer.note = null;
}
function noteCut(layer, { parts, smaller, answered }) {
dropCutNote(layer);
if (parts.length || answered || layer.note || teachesTwist(layer)) return;
say(layer, { words: smaller.length ? CUTS.split : CUTS.idle, aboutCut: true });
}
function stepNote(layer, seconds) {
if (!layer.note) return false;
layer.note.left -= seconds;
if (layer.note.left <= 0) layer.note = null;
return true;
}
},
'src/game/flow/lessons.js': ($out, $need, $part, $here) => {
Object.assign($out, { lessonsOf, lessonNow, retireRule });
const { SECTORS } = $need('src/core/levels.js');
const { canCutAway, foeIsOpen } = $need('src/core/room.js');
const { twistOf } = $need('src/core/room/twists.js');
const { FIRST_ROOM, LESSON_SECONDS } = $need('src/game/flow/numbers.js');
const LESSONS = {
aim: { title: 'HOLD TO AIM', line: 'LET GO TO DASH' },
danger: { title: 'DO NOT DASH INTO A GHOST', line: 'A HIT COSTS ONE OF YOUR 3 LIVES' },
link: { title: 'LINKED GHOSTS', line: 'BURST ONE AND ALL OF THEM BURST' },
twin: { title: 'YOUR TWIN', line: 'IT CUTS WITH YOU, THE OTHER WAY' },
shield: { title: 'NUMBERED GHOSTS', line: 'ONLY THE LOWEST NUMBER CAN BURST' },
dark: { title: 'THE LIGHT IS OUT', line: 'EACH CUT SHOWS WHERE THEY HIDE' },
band: { title: 'THE SLOW WINDOW', line: 'GHOSTS MOVE SLOWLY INSIDE IT' },
spider: { title: 'THE SPIDER', line: 'THE RED DOTS ARE ITS WAY. CUT ITS WALL AWAY.' },
last: { title: 'THE LAST GUARD', line: 'IT KNOWS THE RULES OF ALL FIVE BOSSES' },
};
const SUBJECTS = {
link: (room) => room.foes.some((first) => room.foes.some((foe) => foe !== first && room.twist.links(room, first, foe))),
shield: (room) => room.foes.some((foe) => foe.order !== undefined && !foeIsOpen(room, foe)),
spider: ({ spiders }) => spiders.some((spider) => !(spider.away > 0)),
};
const LINES = {
spider: (room) => (room.spiders.every((spider) => canCutAway(room, spider)) ? null : 'THE RED DOTS ARE ITS WAY. KEEP AWAY.'),
};
function rulesHere({ id, kernel }, { index, rules }) {
if (kernel) return index ? rules.slice(0, 1) : ['last', rules[0]];
return id === FIRST_ROOM && index ? ['danger', 'aim', ...rules] : rules;
}
const wordsOf = (rule) => LESSONS[rule] ?? twistOf(rule).words;
const keyOf = ({ id, rule }, name) => (name === rule ? id : `${id}:${name}`);
const isTold = (told, name) => SECTORS.some((sector) => told.includes(keyOf(sector, name)));
function lessonsOf(run, spec, told) {
if (run.replay) return [];
const sector = SECTORS[run.sector];
return rulesHere(run, spec)
.map((rule) => ({ key: keyOf(sector, rule), rule, words: wordsOf(rule) }))
.filter(({ rule, words }) => words && !isTold(told, rule))
.map((lesson) => ({ ...lesson, words: { ...lesson.words, colour: sector.colour } }));
}
const rulesNow = ({ lessons, room }) => lessons.filter(({ rule }) => SUBJECTS[rule]?.(room) ?? true);
function lessonAt({ taught, spec }, here) {
const now = here[Math.floor(taught / LESSON_SECONDS)];
return now || spec.id === FIRST_ROOM ? now : here.find(({ rule }) => rule === spec.twist) ?? here.at(-1);
}
const adviceOf = ({ room, spec }, { rule }) => (rule === spec.twist ? room.twist.advice(room) : null);
const lineOf = (layer, { rule, words }) => adviceOf(layer, { rule }) ?? LINES[rule]?.(layer.room) ?? words.line;
function shownLesson(layer) {
if (layer.room.over) return null;
const lesson = lessonAt(layer, rulesNow(layer));
return lesson && (lesson.rule !== layer.read || adviceOf(layer, lesson)) ? lesson : null;
}
function lessonNow(layer) {
const lesson = shownLesson(layer);
return lesson && { ...lesson.words, line: lineOf(layer, lesson) };
}
const teachesTwist = (layer) => Boolean(layer.spec.twist) && shownLesson(layer)?.rule === layer.spec.twist;
function retireRule(layer) {
const here = rulesNow(layer);
if (here.length && layer.taught >= here.length * LESSON_SECONDS) layer.read = lessonAt(layer, here)?.rule;
}
Object.assign($out, { teachesTwist });
},
'src/game/flow/layers.js': ($out, $need, $part, $here) => {
Object.assign($out, { newLayer, dressLayer, restartLayer, resumeRun, deeperFrame, growLayers });
const { layerSpec } = $need('src/core/levels.js');
const { createRoom, stepRoom } = $need('src/core/room.js');
const { EASE, GROW, NEST } = $need('src/game/flow/numbers.js');
const { powerIn } = $need('src/game/flow/powers.js');
const STEPS_PER_SECOND = 60;
const STEP = 1 / STEPS_PER_SECOND;
const liveLayer = (run) => run.layers.at(-1);
const easeAfter = (losses) => Math.max(EASE.floor, 1 - EASE.step * losses);
const specOf = (run, { index, losses }) => ({ ...layerSpec(run.id, index, easeAfter(losses)), power: powerIn(run, index) });
function freshRoom(run, layer) {
const spec = specOf(run, layer);
return { spec, room: createRoom(spec), hole: null, note: null, wait: 0, since: 0, taught: 0, healed: false, freeHits: 0 };
}
function newLayer(run, index, frame) {
return {
index, last: index === run.depth - 1, frame,
grow: index ? 0 : 1, losses: 0, presses: 0, idle: 0, ghost: null, lessons: [],
...freshRoom(run, { index, losses: 0 }),
};
}
function runOn(room, seconds) {
const events = [];
for (let left = seconds; left > 0; left -= STEP) events.push(...stepRoom(room, STEP));
return events.every(({ type }) => type === 'bounce');
}
function dressLayer(run) {
const layer = liveLayer(run);
const { idle, spec: { twist, power } } = layer;
const dressed = freshRoom(run, layer);
if (dressed.spec.twist === twist && dressed.spec.power === power) return;
Object.assign(layer, runOn(dressed.room, idle) ? dressed : freshRoom(run, layer));
}
function startAgain(run, layer) {
Object.assign(layer, { presses: 0, idle: 0, ghost: null }, freshRoom(run, layer));
}
function restartLayer(flow) {
const { run } = flow.state;
const layer = liveLayer(run);
startAgain(run, layer);
flow.send('restart', { room: run.id, layer: layer.index });
}
function resumeRun(run) {
const layer = liveLayer(run);
if (layer.room.over === 'won') run.layers.push(newLayer(run, layer.index + 1, deeperFrame(layer)));
else startAgain(run, layer);
}
function deeperFrame({ frame, hole }) {
return { x: frame.x + hole[0] * frame.k, y: frame.y + hole[1] * frame.k, k: frame.k * NEST };
}
function growLayers(run, seconds) {
for (const layer of run?.layers ?? []) layer.grow = Math.min(1, layer.grow + seconds / GROW);
}
Object.assign($out, { liveLayer });
},
'src/game/flow/powers.js': ($out, $need, $part, $here) => {
Object.assign($out, { powerIn, buttonPower, takeGift, bringGift, bringOldGifts, giveGift, stepGift, pressPower });
const { giftOf, growthOf, nextPower, wonPowers, wornPower } = $need('src/core/growth.js');
const { POWER_NAMES, hasPower } = $need('src/core/room/powers.js');
const { recordChanged, sectorOf, sectorSolved } = $need('src/game/flow/board-state.js');
const { notePower } = $need('src/game/flow/notes.js');
const { GIFT_WAIT, POWER_SECONDS, SETTLED } = $need('src/game/flow/numbers.js');
const POWERS_TOLD = 'powers';
function powerIn({ kernel, worn }, index) {
const name = kernel ? POWER_NAMES[index] : worn;
return hasPower(name) ? name : undefined;
}
const growthOnMap = ({ board, record }) => board.gift?.before ?? growthOf(record);
const layerNow = ({ run }) => run.layers.at(-1);
const isInRoom = ({ mode, flight }) => mode === 'room' || ['dive', 'deeper'].includes(flight?.kind);
const isAway = ({ mode, flight }) => ['lock', 'ending'].includes(mode) || flight?.kind === 'lock';
function layerPower(state) {
const { spec, room } = layerNow(state);
return spec.power && !room.power.sleeps(room) ? { name: spec.power, ready: room.charge > 0 } : null;
}
function buttonPower(state) {
if (isAway(state)) return null;
if (isInRoom(state)) return layerPower(state);
const { worn } = growthOnMap(state);
return hasPower(worn) ? { name: worn, ready: true } : null;
}
function showCard(board, name, kind) {
board.card = { name, kind, left: POWER_SECONDS.card };
}
function takeGift(record, id) {
const name = giftOf(id);
if (!name) return null;
const before = growthOf(record);
record.worn = name;
return { name, before };
}
function bringGift(board, { solved, gift }) {
if (!gift) return;
const before = board.gift?.before ?? gift.before;
board.gift = { name: gift.name, before, at: sectorSolved(board, sectorOf(solved)) ? GIFT_WAIT.place : GIFT_WAIT.padlock };
}
function bringOldGifts(flow) {
const { board, record } = flow.state;
const name = wornPower(record);
if (!name || record.told.includes(POWERS_TOLD)) return;
board.gift = { name, before: { won: 0, worn: null }, at: SETTLED + GIFT_WAIT.start };
}
const giftWaits = ({ gift }) => hasPower(gift?.name);
function tellPowers(flow) {
const { told } = flow.state.record;
if (told.includes(POWERS_TOLD)) return;
told.push(POWERS_TOLD);
recordChanged(flow);
}
function giveGift(flow) {
const { board } = flow.state;
if (!giftWaits(board)) return false;
const { name } = board.gift;
board.gift = null;
showCard(board, name, 'won');
tellPowers(flow);
flow.send('power-won', { name });
return true;
}
function stepGift(flow) {
const { mode, board: { gift, arrived } } = flow.state;
if (mode === 'board' && arrived >= gift?.at) giveGift(flow);
}
function pressOnMap(flow) {
if (flow.goal || giveGift(flow)) return;
const { board, record } = flow.state;
const hasChoice = wonPowers(record).length > 1;
if (hasChoice) {
record.worn = nextPower(record);
recordChanged(flow);
}
const name = wornPower(record);
showCard(board, name, 'told');
flow.send(hasChoice ? 'worn' : 'power-told', { name });
}
const pressInRoom = ({ state }) => notePower(layerNow(state), state.power.name);
const PRESSES = { board: pressOnMap, room: pressInRoom };
function pressPower(flow) {
if (flow.state.power) PRESSES[flow.state.mode]?.(flow);
}
Object.assign($out, { growthOnMap });
},
'src/game/flow/board-state.js': ($out, $need, $part, $here) => {
Object.assign($out, { syncBoard, newBoard, recordChanged, sectorSolved, nextSector, useKeys, ringAtHome, stepBoard });
const { finalWaits } = $need('src/core/gate.js');
const { KERNEL, ROOMS, openRooms, roomById } = $need('src/core/levels.js');
const { starsOf } = $need('src/core/skill.js');
const { isSolved } = $need('src/game/record.js');
const { FIRST_ROOM, SETTLED, WAVE_SECONDS } = $need('src/game/flow/numbers.js');
const BOARD_ROOMS = [...ROOMS, KERNEL];
const frameOfRoom = ({ x, y, k }) => ({ x, y, k });
const NO_STARS = starsOf(null);
function echoState({ echo, looks }) {
if (!echo) return null;
return looks[echo] ? 'open' : 'new';
}
function syncBoard({ board, record }) {
const ids = ROOMS.map((room) => room.id);
board.solved = ids.filter((id) => isSolved(record, id));
board.open = openRooms(board.solved);
board.pending = ids.filter((id) => record.cleared[id] && !isSolved(record, id));
if (record.cleared[KERNEL.id] && finalWaits(record)) board.pending.push(KERNEL.id);
board.stars = Object.fromEntries(board.solved.map((id) => [id, starsOf(record.locks[id].best)]));
board.echo = echoState(record);
board.hasSkill = board.solved.length > 0 || Object.values(record.looks).some(({ n }) => n > 0);
}
function newBoard(record) {
const board = {
solved: [], open: [], pending: [], news: [], arrived: SETTLED,
here: FIRST_ROOM, selected: null, refused: null, wave: null, done: null, next: null, tip: null, earned: null,
echoSolved: null, gift: null, card: null, keys: false,
};
syncBoard({ board, record });
board.here = board.solved.at(-1) ?? FIRST_ROOM;
return board;
}
function recordChanged(flow) {
syncBoard(flow.state);
flow.send('record');
}
function sectorSolved(board, sector) {
return ROOMS.filter((room) => room.sector === sector).every((room) => board.solved.includes(room.id));
}
const sectorOf = (id) => roomById(id).sector;
function nextSector({ open, solved }) {
const id = open.find((one) => one !== KERNEL.id && !solved.includes(one));
return id ? sectorOf(id) : null;
}
function stepWords(board, name, seconds) {
if (!board[name]) return;
board[name].left -= seconds;
if (board[name].left <= 0) board[name] = null;
}
function useKeys(board, on) {
board.keys = on;
if (!on) board.selected = null;
}
function ringAtHome({ mode, board }) {
if (mode === 'board' && board.keys) board.selected ??= board.here;
}
function stepEchoMark(board, seconds) {
if (!board.echoSolved?.isCovered()) stepWords(board, 'echoSolved', seconds);
}
function stepWave(board, seconds) {
if (!board.wave) return;
board.wave.elapsed += seconds;
if (board.wave.elapsed >= WAVE_SECONDS) board.wave = null;
}
function stepBoard(board, seconds, flying) {
if (!flying) board.arrived += seconds;
if (flying) Object.assign(board, { echoSolved: null, card: null });
for (const name of ['refused', 'card']) stepWords(board, name, seconds);
stepEchoMark(board, seconds);
stepWave(board, seconds);
}
Object.assign($out, { BOARD_ROOMS, frameOfRoom, NO_STARS, sectorOf });
},
'src/game/flow/ghost.js': ($out, $need, $part, $here) => {
Object.assign($out, { leadOf, stepGhost });
const { areaOf, distance, rimPoint } = $need('src/core/geometry.js');
const { closestPass, previewAim, radiusOf } = $need('src/core/room.js');
const { FIRST_ROOM, GHOST_IDLE, GHOST_LINE, LEAD } = $need('src/game/flow/numbers.js');
const clearanceOf = (room, path) => Math.min(...room.foes.map((foe) => closestPass(room, path, foe)));
const pointOf = ({ from, dir, length }) => [
from[0] + dir[0] * length * GHOST_LINE.reach, from[1] + dir[1] * length * GHOST_LINE.reach,
];
function rate(room, goal) {
const preview = previewAim(room, goal);
if (!preview) return null;
const [path] = preview.paths;
const gain = preview.gains.reduce((sum, shape) => sum + areaOf(shape), 0) / room.total;
const short = Math.min(0, clearanceOf(room, path) - GHOST_LINE.clear);
return { path, target: pointOf(path), score: short || preview.bursts.length + gain };
}
function bestCut(room) {
const { length } = room.rim;
const goals = Array.from({ length: GHOST_LINE.goals }, (_, i) => rimPoint(room.rim, (i / GHOST_LINE.goals) * length));
const cuts = goals.map((goal) => rate(room, goal)).filter(Boolean);
return cuts.reduce((best, cut) => (best && best.score >= cut.score ? best : cut), null);
}
function hitsTapped(room, point) {
const paths = previewAim(room, point)?.paths ?? [];
return room.foes.some((foe) => distance([foe.x, foe.y], point) <= LEAD.reach
&& paths.some((path) => closestPass(room, path, foe) < radiusOf(foe) + LEAD.slack));
}
const needsLead = ({ id, replay }, { freeHits, losses }) => id === FIRST_ROOM && !replay && (freeHits >= LEAD.hits || losses > 0);
function leadOf(run, { room, freeHits, losses, ghost }, point) {
if (!needsLead(run, { freeHits, losses }) || room.dash || !hitsTapped(room, point)) return null;
return (ghost ?? bestCut(room))?.target ?? null;
}
function stepGhost(layer) {
const { room } = layer;
if (room.over || (layer.presses > 0 && layer.idle <= GHOST_IDLE)) {
layer.ghost = null;
} else if (!layer.ghost || clearanceOf(room, layer.ghost.path) < GHOST_LINE.held) {
layer.ghost = bestCut(room);
}
}
},
'src/game/flow/call.js': ($out, $need, $part, $here) => {
Object.assign($out, { callFrom });
const { ROOMS, SECTORS } = $need('src/core/levels.js');
const { nextSector } = $need('src/game/flow/board-state.js');
const { NEXT_PLACE } = $need('src/game/flow/numbers.js');
const roomsOf = (sector) => ROOMS.filter((room) => room.sector === sector);
function leftIn(sector, { solved }) {
const left = roomsOf(sector).filter(({ id }) => !solved.includes(id));
if (left.length > 1) return `${left.length} ROOMS LEFT`;
return left[0].boss ? 'ONLY ITS BOSS IS LEFT' : '1 ROOM LEFT';
}
const doneWords = (sector) => `${SECTORS[sector].place}\nALL ${roomsOf(sector).length} ROOMS ARE OPEN`;
function callFrom(board) {
const { next, arrived, done } = board;
if (next !== null && arrived < NEXT_PLACE) return { sector: done, words: doneWords(done) };
const sector = next ?? nextSector(board);
if (sector === null) return null;
const lead = next === null ? 'WAKE' : 'NOW WAKE';
return { sector, words: `${lead} ${SECTORS[sector].place}\n${leftIn(sector, board)}` };
}
},
'src/game/flow/room-run.js': ($out, $need, $part, $here) => {
Object.assign($out, { dressLate, restartRoom, enterRoom, pressRoom, confirmRoom, leaveByMap, stepRun });
const { hasLock } = $need('src/core/gate.js');
const { centerOf } = $need('src/core/geometry.js');
const { growthOf } = $need('src/core/growth.js');
const { startDash, stepRoom } = $need('src/core/room.js');
const { isSolved } = $need('src/game/record.js');
const { isCancel } = $need('src/game/flow/aim.js');
const { frameOfRoom, recordChanged } = $need('src/game/flow/board-state.js');
const { layerTarget, spotTarget, startFlight } = $need('src/game/flow/flights.js');
const { leadOf } = $need('src/game/flow/ghost.js');
const { isNew, stepHelp } = $need('src/game/flow/hints.js');
const { flyHome } = $need('src/game/flow/home.js');
const { deeperFrame, dressLayer, liveLayer, newLayer, restartLayer, resumeRun } = $need('src/game/flow/layers.js');
const { lessonsOf } = $need('src/game/flow/lessons.js');
const { flyToLock } = $need('src/game/flow/lock.js');
const { dropCutNote, noteCut, noteHit, noteLead } = $need('src/game/flow/notes.js');
const { GHOST_IDLE, PADLOCK_RISE, PAUSE, RESTART_PRESS } = $need('src/game/flow/numbers.js');
const HEARTS_TOLD = 'hearts';
function teach({ run, record }) {
const layer = liveLayer(run);
layer.lessons = lessonsOf(run, layer.spec, record.told);
}
function arriveInRoom(flow) {
const { state } = flow;
dressLayer(state.run);
state.mode = 'room';
teach(state);
if (flow.early) pressRoom(flow, flow.early);
flow.early = null;
}
function dressLate({ state }) {
if (state.mode !== 'room' || liveLayer(state.run).presses) return;
dressLayer(state.run);
teach(state);
}
function startAnew(flow) {
restartLayer(flow);
teach(flow.state);
}
function restartRoom(flow) {
const { state } = flow;
if (state.mode !== 'room' || liveLayer(state.run).room.over) return;
startAnew(flow);
}
function newRun(record, room) {
const { id, sector, depth, kernel = false } = room;
const look = { id, sector, kernel, replay: isSolved(record, id), locked: hasLock(record, room) };
const run = { ...look, ...growthOf(record), losses: 0, cuts: 0, depth, layers: [] };
run.layers.push(newLayer(run, 0, frameOfRoom(room)));
return run;
}
function takeRun({ left, state }, room) {
const run = left.get(room.id);
if (!run) return newRun(state.record, room);
left.delete(room.id);
Object.assign(run, growthOf(state.record));
resumeRun(run);
return run;
}
function enterRoom(flow, room, from) {
const { state } = flow;
const run = takeRun(flow, room);
const layer = liveLayer(run);
state.run = run;
state.board.here = room.id;
flow.send('room-enter', { room: room.id, sector: room.sector, cold: !from });
if (from) startFlight(flow, { kind: 'dive', from, to: layerTarget(layer), passed: layer.index }, arriveInRoom);
else arriveInRoom(flow);
}
function pressRoom(flow, point) {
const layer = liveLayer(flow.state.run);
if (layer.room.over) {
if (layer.room.over === 'lost' && layer.since > RESTART_PRESS) startAnew(flow);
return;
}
if (isCancel(layer.room, point)) return;
layer.idle = 0;
layer.presses += 1;
const lead = leadOf(flow.state.run, layer, point);
if (lead) noteLead(layer);
startDash(layer.room, lead ?? point);
}
function confirmRoom(flow) {
const { aim, run } = flow.state;
pressRoom(flow, aim?.target ?? centerOf(liveLayer(run).room.shape));
}
const isWon = ({ last, room }) => last && room.over === 'won';
function leaveRun(flow) {
const { run } = flow.state;
const layer = liveLayer(run);
const beaten = run.kernel && !run.locked && isWon(layer);
flyHome(flow, layerTarget(layer), beaten ? { losses: run.losses } : {});
}
function leaveByMap(flow) {
const { newcomer, run } = flow.state;
if (newcomer) return;
if (!isWon(liveLayer(run))) flow.left.set(run.id, run);
flow.send('map-open');
leaveRun(flow);
}
function learn(flow, { lessons }) {
if (!lessons.length) return;
flow.state.record.told.push(...lessons.map(({ key }) => key));
recordChanged(flow);
}
function clearRoom(flow) {
const { run, record } = flow.state;
flow.send('room-clear', { room: run.id, cuts: run.cuts, losses: run.losses });
if (!run.locked) return;
record.cleared[run.id] = true;
recordChanged(flow);
}
function onWon(flow, layer) {
layer.wait = PAUSE.won;
layer.note = null;
flow.send('layer-clear', { room: flow.state.run.id, layer: layer.index, last: layer.last });
learn(flow, layer);
if (layer.last) clearRoom(flow);
}
function onLost(flow, layer) {
const { run } = flow.state;
layer.wait = PAUSE.lost;
layer.losses += 1;
run.losses += 1;
flow.send('loss', { room: run.id, layer: layer.index, losses: run.losses });
}
function onCut(flow, layer, cut) {
flow.state.run.cuts += 1;
if (isNew(flow.state.board) && !layer.room.over) noteCut(layer, cut);
}
function onHit(_, layer, blow) {
noteHit(layer, blow);
if (!blow.free) return;
layer.idle = GHOST_IDLE;
layer.freeHits += 1;
}
function onBurst(_, layer, { x, y, boss }) {
if (layer.sealed !== layer.room) layer.hole = [x, y];
if (boss) layer.sealed = layer.room;
dropCutNote(layer);
}
const REACTIONS = {
burst: onBurst,
cut: onCut,
hit: onHit,
won: onWon,
lost: onLost,
};
function hear(flow, layer, event) {
flow.send('room', { layer: layer.index, event });
REACTIONS[event.type]?.(flow, layer, event);
}
function tellOfHearts(flow, { room }, next) {
const { board, record } = flow.state;
if (room.hearts >= next.room.hearts || !isNew(board) || record.told.includes(HEARTS_TOLD)) return;
record.told.push(HEARTS_TOLD);
next.healed = true;
recordChanged(flow);
}
function goDeeper(flow, layer) {
const { run } = flow.state;
const next = newLayer(run, layer.index + 1, deeperFrame(layer));
tellOfHearts(flow, layer, next);
run.layers.push(next);
startFlight(flow, { kind: 'deeper', from: layerTarget(layer), to: layerTarget(next) }, arriveInRoom);
}
function moveOn(flow, layer) {
const { run } = flow.state;
if (layer.room.over === 'lost') startAnew(flow);
else if (!layer.last) goDeeper(flow, layer);
else if (!run.locked) leaveRun(flow);
else if (layer.since > PADLOCK_RISE) {
flow.losses = run.losses;
flyToLock(flow, run.id, { from: layerTarget(layer), to: spotTarget(layer.frame, layer.hole) });
}
}
function stepRun(flow, seconds) {
const layer = liveLayer(flow.state.run);
layer.idle += seconds;
for (const event of stepRoom(layer.room, seconds)) hear(flow, layer, event);
stepHelp(flow.state.run, seconds);
if (!layer.room.over) return;
layer.since += seconds;
layer.wait = Math.max(0, layer.wait - seconds);
if (!layer.wait) moveOn(flow, layer);
}
},
'src/game/flow/lock.js': ($out, $need, $part, $here) => {
Object.assign($out, { openScreen, openLock, endPractice, openEcho, openSkill, flyToLock, keepWork, callEcho, solveLock });
const { nextEcho } = $need('src/core/echo.js');
const { FAMILIES } = $need('src/core/families.js');
const { GATE, finalWaits, isGated, lastPlace, missed, practised, testNow } = $need('src/core/gate.js');
const { KERNEL } = $need('src/core/levels.js');
const { RUNG, betterLook, countStars, isBorrowed, newLook, rungNow } = $need('src/core/skill.js');
const { isSolved } = $need('src/game/record.js');
const { worseLook, worseTest } = $need('src/game/record/merge.js');
const { NO_STARS, recordChanged } = $need('src/game/flow/board-state.js');
const { startFlight } = $need('src/game/flow/flights.js');
const { takeGift } = $need('src/game/flow/powers.js');
function openScreen(flow, lock) {
const { state } = flow;
state.mode = 'lock';
state.lock = lock;
state.board.tip = null;
state.board.echoSolved = null;
flow.send('lock-open', lock);
}
function startLook({ looks }, id, rung) {
if (looks[id]) return false;
looks[id] = newLook(rung);
return true;
}
function openWork(flow, { kind, id, rung }) {
if (startLook(flow.state.record, id, rung)) recordChanged(flow);
openScreen(flow, { kind, id });
}
function takeTest(record, id, next) {
const held = record.tests[id];
if (next === held) return false;
record.tests[id] = next;
delete record.open[id];
if (!isBorrowed(id, next.problem)) startLook(record, next.problem, GATE.testRung);
return true;
}
function openTest(flow, id) {
const { record } = flow.state;
if (takeTest(record, id, testNow(record, id))) recordChanged(flow);
openScreen(flow, { kind: 'lock', id });
}
function openLock(flow, id) {
const { record } = flow.state;
if (isSolved(record, id)) openScreen(flow, { kind: 'card', id });
else if (isGated(id)) openTest(flow, id);
else openWork(flow, { kind: 'lock', id, rung: rungNow(record) });
}
function endPractice(flow) {
const { mode, lock, record } = flow.state;
if (mode !== 'lock' || !record.tests[lock.id]) return;
if (takeTest(record, lock.id, practised(record, lock.id))) recordChanged(flow);
}
function openEcho(flow) {
const { mode, record } = flow.state;
if (mode === 'board' && record.echo) openWork(flow, { kind: 'echo', id: record.echo, rung: RUNG.allLines });
}
function openSkill(flow) {
if (flow.state.mode === 'board') openScreen(flow, { kind: 'skill', id: null });
}
function flyToLock(flow, id, leg) {
flow.lockSpot = leg.to;
startFlight(flow, { kind: 'lock', ...leg }, (arrived) => openLock(arrived, id));
}
const isClosed = (record, id) => record.looks[id]?.n > 0;
function keepLook(record, id, look) {
if (!isClosed(record, id)) record.looks[id] = worseLook(record.looks[id], look);
}
function keepTest(record, id, { look, open, test: { isMissed, ...test } }) {
if (!isBorrowed(id, test.problem)) keepLook(record, test.problem, look);
const now = worseTest(record.tests[id], test);
record.open[id] = open;
if (isMissed) takeTest(record, id, missed(record, now));
else record.tests[id] = now;
}
const isDone = (record, id) => (id === KERNEL.id ? !finalWaits(record) : isSolved(record, id) || isClosed(record, id));
function keepWork(flow, work) {
const { mode, lock, record } = flow.state;
if (mode !== 'lock' || !['lock', 'echo'].includes(lock.kind) || isDone(record, lock.id)) return;
if (work.test) {
keepTest(record, lock.id, work);
} else {
keepLook(record, lock.id, work.look);
record.open[lock.id] = work.open;
}
recordChanged(flow);
}
function callEcho(record) {
const held = record.echo;
record.echo = nextEcho(record);
return record.echo === held ? null : record.echo;
}
function closeLook(record, id, look) {
record.looks[id] = { ...worseLook(record.looks[id], look), n: lastPlace(record) + 1 };
delete record.open[id];
return record.looks[id];
}
function keepSolve(record, problem, look) {
if (record.echo === problem) record.echo = null;
return isClosed(record, problem) ? look : closeLook(record, problem, look);
}
const MARK_SECONDS = 5;
function markEcho(state, id, look) {
const { name } = FAMILIES.find(({ echoes }) => echoes.includes(id));
const isCovered = () => state.mode === 'lock';
state.board.echoSolved = { family: name, stars: countStars(look), left: MARK_SECONDS, isCovered };
}
function solveEcho(state, { id }, look) {
const { record } = state;
if (isClosed(record, id)) return { kept: look, clears: 1, outcome: {} };
const kept = closeLook(record, id, look);
markEcho(state, id, kept);
record.echo = null;
return { kept, clears: 1, outcome: {} };
}
function passTest(record, id, before) {
const test = record.tests[id];
if (test && !test.isPassed) Object.assign(test, { isPassed: true }, lastPlace(record) === before && { passedAt: before });
}
function solveRoom({ record, board }, { id }, look) {
const isFirst = !isSolved(record, id);
const before = lastPlace(record);
const test = record.tests[id];
const problem = test?.problem ?? id;
const kept = isFirst && !isBorrowed(id, problem) ? keepSolve(record, problem, look) : look;
delete record.open[id];
const gift = isFirst ? takeGift(record, id) : null;
const { clears, best } = record.locks[id] ?? { clears: 0, best: null };
record.locks[id] = { clears: clears + 1, best: betterLook(best, kept) };
delete record.cleared[id];
if (isFirst) passTest(record, id, before);
const outcome = { solved: isFirst ? id : null, gift, openBefore: board.open, earned: { id, before: board.stars[id] ?? NO_STARS } };
return { kept, clears: clears + 1, outcome };
}
function solveFinal({ record }, { losses }, look) {
const test = record.tests[KERNEL.id];
const before = lastPlace(record);
const kept = keepSolve(record, test.problem, look);
passTest(record, KERNEL.id, before);
delete record.cleared[KERNEL.id];
delete record.open[KERNEL.id];
return { kept, clears: 1, outcome: { losses } };
}
const SOLVES = { lock: solveRoom, card: solveRoom, echo: solveEcho, final: solveFinal };
function solveLock(flow, { look }) {
const { state } = flow;
const { mode, lock, record } = state;
if (mode !== 'lock' || !SOLVES[lock.kind]) return null;
const kind = lock.id === KERNEL.id ? 'final' : lock.kind;
const { kept, clears, outcome } = SOLVES[kind](state, { id: lock.id, losses: flow.losses }, look);
flow.outcome = { ...outcome, echo: callEcho(record) };
flow.send('lock-cleared', { kind, id: lock.id, stars: countStars(kept), clears });
recordChanged(flow);
return kept;
}
},
'src/game/flow/flights.js': ($out, $need, $part, $here) => {
Object.assign($out, { startFlight, stepFlight });
const { BOARD_FRAME } = $need('src/core/board.js');
const { groundRound } = $need('src/core/room/twists.js');
const { CALM_FLIGHT, FLIGHT_SECONDS, PASS_SECONDS } = $need('src/game/flow/numbers.js');
const boardTarget = () => ({ view: 'board' });
const layerTarget = ({ frame, room }) => ({ view: 'layer', frame, shape: room.shape, ground: groundRound(room) });
const spotTarget = (frame, at) => ({ view: 'spot', frame, at });
const frameOf = (target) => target.frame ?? BOARD_FRAME;
function startFlight(flow, { kind, from, to, passed = 0 }, arrive) {
const { state } = flow;
const full = FLIGHT_SECONDS[kind] + passed * PASS_SECONDS;
const seconds = flow.calm ? Math.min(full, CALM_FLIGHT) : full;
state.mode = 'flight';
state.flight = { kind, seconds, elapsed: 0, from, to };
state.aim = null;
state.lock = null;
Object.assign(state.board, { news: [], selected: null, refused: null, next: null, tip: null, earned: null });
flow.arrive = arrive;
flow.early = null;
flow.send('flight', { kind, from: frameOf(from), to: frameOf(to) });
}
function stepFlight(flow, seconds) {
const { flight } = flow.state;
flight.elapsed += seconds;
if (flight.elapsed < flight.seconds) return;
flow.state.flight = null;
flow.send('arrive', { kind: flight.kind });
flow.arrive(flow);
}
Object.assign($out, { boardTarget, layerTarget, spotTarget });
},
'src/core/echo.js': ($out, $need, $part, $here) => {
Object.assign($out, { nextEcho });
const { ECHOES, FAMILIES } = $need('src/core/families.js');
const { isOfBoss } = $need('src/core/gate.js');
const { seeded } = $need('src/core/random.js');
const { lookOfLock } = $need('src/core/skill.js');
const LOCKS_BETWEEN = 2;
const FAMILIES_NEEDED = 2;
const LOCKS = FAMILIES.flatMap(({ locks }) => locks);
const isSolved = (record, id) => Object.hasOwn(record.locks, id);
const placeOf = (record, id) => lookOfLock(record, id)?.n ?? 0;
const echoPlace = (record, id) => (isOfBoss(record, id) ? 0 : record.looks[id]?.n ?? 0);
function isDue(record) {
const lastEcho = Math.max(...ECHOES.map((id) => echoPlace(record, id)));
const since = LOCKS.filter((id) => isSolved(record, id) && placeOf(record, id) >= lastEcho);
return since.length >= LOCKS_BETWEEN || LOCKS.every((id) => isSolved(record, id));
}
function hasOldLock(record, { locks }) {
const last = Math.max(...LOCKS.map((id) => placeOf(record, id)));
return locks.some((id) => isSolved(record, id) && (last === 0 || placeOf(record, id) < last));
}
const closedLooks = ({ looks }) => Object.values(looks).filter(({ n }) => n > 0).length;
function nextEcho(record, random = seeded(closedLooks(record))) {
if (record.echo) return record.echo;
const known = FAMILIES.filter(({ locks }) => locks.some((id) => isSolved(record, id)));
if (known.length < FAMILIES_NEEDED || !isDue(record)) return null;
const next = known.filter((family) => hasOldLock(record, family)).map(({ echoes }) => echoes.find((id) => !record.looks[id])).filter(Boolean);
return next[Math.floor(random() * next.length)] ?? null;
}
},
'src/game/flow/home.js': ($out, $need, $part, $here) => {
Object.assign($out, { arriveHome, flyHome });
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { nextSector, sectorOf, sectorSolved } = $need('src/game/flow/board-state.js');
const { startEnding } = $need('src/game/flow/ending.js');
const { boardTarget, startFlight } = $need('src/game/flow/flights.js');
const { bringGift } = $need('src/game/flow/powers.js');
const { giveTip } = $need('src/game/flow/tips.js');
function announceSector(flow, key) {
const { board } = flow.state;
const sector = sectorOf(key);
if (!sectorSolved(board, sector)) return;
board.wave = { sector, elapsed: 0 };
Object.assign(board, { done: sector, next: nextSector(board) });
flow.send('sector-complete', { sector });
}
function announce(flow, key) {
const { board } = flow.state;
if (board.news.length) flow.send('rooms-opened', { rooms: [...board.news] });
announceSector(flow, key);
if (board.solved.length === ROOMS.length) flow.send('kernel-open');
}
function arriveHome(flow, { solved, earned, echo, losses }) {
const { state } = flow;
state.mode = 'board';
state.run = null;
if (solved) announce(flow, solved);
if (echo) flow.send('echo-ready', { id: echo });
if (losses !== undefined) startEnding(flow, losses);
else if (!flow.goal) giveTip(flow, earned);
}
function newRooms(open, before) {
return open.filter((id) => id !== KERNEL.id && !before.includes(id));
}
function flyHome(flow, from, outcome = {}) {
const { board } = flow.state;
startFlight(flow, { kind: 'out', from, to: boardTarget() }, (home) => arriveHome(home, outcome));
board.arrived = 0;
board.earned = outcome.earned ?? null;
bringGift(board, outcome);
if (outcome.solved) board.news = newRooms(board.open, outcome.openBefore);
}
},
'src/game/flow/ending.js': ($out, $need, $part, $here) => {
Object.assign($out, { openResult, startEnding, stepEnding, skipEnding, closeEnding });
const { ENDING, beatsBetween } = $need('src/core/ending.js');
const { recordChanged } = $need('src/game/flow/board-state.js');
const { openScreen } = $need('src/game/flow/lock.js');
const { ENDING_PRESS } = $need('src/game/flow/numbers.js');
function openResult(flow) {
flow.state.ending.elapsed = ENDING.over;
openScreen(flow, { kind: 'result', id: null });
}
function startEnding(flow, losses) {
flow.state.mode = 'ending';
flow.state.ending = { elapsed: 0 };
flow.send('ending', { losses });
if (flow.calm) openResult(flow);
}
function stepEnding(flow, seconds) {
const { ending } = flow.state;
const before = ending.elapsed;
ending.elapsed += seconds;
for (const beat of beatsBetween(before, ending.elapsed)) flow.send('ending-beat', { beat });
if (ending.elapsed >= ENDING.over) openResult(flow);
}
function skipEnding(flow) {
if (flow.state.ending.elapsed >= ENDING_PRESS) openResult(flow);
}
function closeEnding(flow) {
flow.state.mode = 'board';
flow.state.ending = null;
flow.state.record.ended = true;
recordChanged(flow);
}
},
'src/game/flow/aim.js': ($out, $need, $part, $here) => {
Object.assign($out, { aimAt, refreshAim, turnAim });
const { centerOf, distance } = $need('src/core/geometry.js');
const { previewAim } = $need('src/core/room.js');
const { liveLayer } = $need('src/game/flow/layers.js');
const { CANCEL_RADIUS, KEY_AIM } = $need('src/game/flow/numbers.js');
const isCancel = (room, point) => distance(point, [room.hero.x, room.hero.y]) < CANCEL_RADIUS;
function aimOf(room, target, before) {
const near = isCancel(room, target);
const cancel = near && Boolean(before?.preview || before?.cancel);
const blind = near || room.dash || room.over;
return { target, cancel, preview: blind ? null : previewAim(room, target) };
}
function aimAt(state, point) {
state.aim = point && state.mode === 'room' ? aimOf(liveLayer(state.run).room, point, state.aim) : null;
}
function refreshAim(state) {
if (state.aim) aimAt(state, state.aim.target);
}
function turnAim({ state }, [wayX, wayY]) {
const { room } = liveLayer(state.run);
if (!state.aim) {
aimAt(state, centerOf(room.shape));
return;
}
const { x: heroX, y: heroY } = room.hero;
const [targetX, targetY] = state.aim.target;
const angle = Math.atan2(targetY - heroY, targetX - heroX) + (wayX + wayY) * KEY_AIM.turn;
aimAt(state, [heroX + Math.cos(angle) * KEY_AIM.reach, heroY + Math.sin(angle) * KEY_AIM.reach]);
}
Object.assign($out, { isCancel });
},
'src/game/flow/leave.js': ($out, $need, $part, $here) => {
Object.assign($out, { leaveLock });
const { roomById } = $need('src/core/levels.js');
const { closeEnding } = $need('src/game/flow/ending.js');
const { arriveHome, flyHome } = $need('src/game/flow/home.js');
const { enterRoom } = $need('src/game/flow/room-run.js');
const AT_A_ROOM = ['lock', 'card'];
function uncover(flow, outcome) {
const { state } = flow;
state.lock = null;
if (state.ending) closeEnding(flow);
arriveHome(flow, outcome);
}
function goBack(flow, outcome) {
if (AT_A_ROOM.includes(flow.state.lock.kind)) flyHome(flow, flow.lockSpot, outcome);
else uncover(flow, outcome);
}
function leaveLock(flow, goal = null) {
const { state, outcome } = flow;
if (state.mode !== 'lock') return;
if (state.lock.kind === 'lock' && !outcome) flow.send('map-open');
flow.outcome = null;
if (goal?.kind === 'play') {
enterRoom(flow, roomById(goal.id), flow.lockSpot);
return;
}
flow.goal = goal;
goBack(flow, outcome ?? {});
if (goal?.kind === 'room') state.board.selected = goal.id;
}
},
'src/game/flow/goals.js': ($out, $need, $part, $here) => {
Object.assign($out, { goOn });
const { roomById } = $need('src/core/levels.js');
const { pickRoom, pressBoard } = $need('src/game/flow/board-input.js');
const { openEcho } = $need('src/game/flow/lock.js');
const GOALS = {
press: (flow, { point }) => pressBoard(flow, point),
room: (flow, { id }) => pickRoom(flow, roomById(id)),
echo: openEcho,
};
function goOn(flow, seconds) {
const { state, goal } = flow;
if (!goal || state.flight) return;
goal.wait -= seconds;
if (goal.wait > 0) return;
flow.goal = null;
if (state.mode === 'board') GOALS[goal.kind](flow, goal);
}
},
'src/game/flow/board-input.js': ($out, $need, $part, $here) => {
Object.assign($out, { pickRoom, pressBoard, pressAhead, turnBoard, confirmBoard });
const { pieceAt } = $need('src/core/board.js');
const { roomById } = $need('src/core/levels.js');
const { BOARD_ROOMS, frameOfRoom } = $need('src/game/flow/board-state.js');
const { boardTarget, spotTarget } = $need('src/game/flow/flights.js');
const { flyToLock } = $need('src/game/flow/lock.js');
const { EARLY_PRESS, GIFT_SEEN, GIFT_WAIT, KEY_VIEW, REFUSED_SECONDS } = $need('src/game/flow/numbers.js');
const { giveGift } = $need('src/game/flow/powers.js');
const { enterRoom } = $need('src/game/flow/room-run.js');
const canEnter = (board, { id }) => board.open.includes(id) || board.pending.includes(id);
function roomAt(point) {
const index = pieceAt(point);
return BOARD_ROOMS.find((room) => room.index === index);
}
function visitLock(flow, room) {
flow.state.run = null;
flow.state.board.here = room.id;
const to = spotTarget(frameOfRoom(room), [0, 0]);
flyToLock(flow, room.id, { from: boardTarget(), to });
}
function refuse(flow, room) {
flow.state.board.refused = { room: room.id, left: REFUSED_SECONDS };
flow.send('refused', { room: room.id });
}
function pickRoom(flow, room) {
const { board } = flow.state;
flow.goal = null;
if (!canEnter(board, room)) {
refuse(flow, room);
return;
}
board.selected = room.id;
if (giveGift(flow)) {
flow.goal = { kind: 'room', id: room.id, wait: GIFT_SEEN };
return;
}
if (board.pending.includes(room.id) || board.solved.includes(room.id)) visitLock(flow, room);
else enterRoom(flow, room, boardTarget());
}
function pressBoard(flow, point) {
const { board } = flow.state;
board.echoSolved = null;
const room = roomAt(point);
if (room) pickRoom(flow, room);
else if (board.arrived >= GIFT_WAIT.padlock) giveGift(flow);
}
function keepForLayer(flow, [across, down]) {
const { flight } = flow.state;
if (flight.seconds - flight.elapsed > EARLY_PRESS) return;
const { frame } = flight.to;
flow.early = [(across - frame.x) / frame.k, (down - frame.y) / frame.k];
}
function pressAhead(flow, point) {
const { flight } = flow.state;
if (flight.kind === 'dive' || flight.kind === 'deeper') keepForLayer(flow, point);
if (flight.kind === 'out' && flight.elapsed >= flight.seconds / 2) flow.goal = { kind: 'press', point };
}
function farness(from, room, [wayX, wayY]) {
const [across, down] = [room.x - from.x, room.y - from.y];
const along = across * wayX + down * wayY;
const aside = Math.abs(across * wayY - down * wayX);
return aside > along * KEY_VIEW.wide ? Infinity : along + aside * KEY_VIEW.aside;
}
function turnBoard({ state }, way) {
const { board } = state;
const from = roomById(board.selected ?? board.here);
const seen = BOARD_ROOMS.filter((room) => room !== from && canEnter(board, room))
.map((room) => ({ id: room.id, far: farness(from, room, way) }))
.filter(({ far }) => far < Infinity)
.sort((one, other) => one.far - other.far);
board.selected = (seen[0] ?? from).id;
}
function confirmBoard(flow) {
const room = roomById(flow.state.board.selected);
if (room) pressBoard(flow, [room.x, room.y]);
}
},
'src/bring.js': ($out, $need, $part, $here) => {
Object.assign($out, { bring });
const QUIET = 600;
const LOADING = { text: 'LOADING', buttons: [] };
const LOST = {
lock: 'THE LOCK DID NOT LOAD.',
rule: 'A PART OF THIS ROOM DID NOT LOAD.',
music: 'THE MUSIC DID NOT LOAD.',
};
const NEW_VERSION = 'THE GAME HAS A NEW VERSION.';
function say({ shell }, plan, { text, buttons }) {
const { part, isWanted, exit = [] } = plan;
if (isWanted()) shell.note({ part, plan, text, buttons: [...buttons, ...exit] });
else shell.dropNote(part, plan);
}
async function askSite(win) {
try {
const answer = await win.fetch(win.location.href, { cache: 'no-store' });
return answer.ok ? await answer.text() : null;
} catch {
return null;
}
}
async function isOld(win) {
const start = win.document.querySelector('script[type="module"]');
const version = start && new URL(start.src).searchParams.get('v');
const page = version && await askSite(win);
return Boolean(page) && !page.includes(version);
}
async function sayLost(host, plan, asks) {
const again = { act: 'again', text: 'TRY AGAIN', call: () => bring(host, plan, asks + 1) };
const anew = { act: 'again', text: 'RELOAD', call: () => reload(host, plan) };
const helpsAnew = asks > 0 && await isOld(host.win);
say(host, plan, helpsAnew ? { text: NEW_VERSION, buttons: [anew] } : { text: LOST[plan.part], buttons: [again] });
}
async function reload(host, plan) {
say(host, plan, LOADING);
const page = await askSite(host.win);
if (!plan.isWanted()) host.shell.dropNote(plan.part, plan);
else if (page) host.win.location.reload();
else await sayLost(host, plan, 1);
}
async function bring(host, plan, asks = 0) {
const { win, shell } = host;
if (asks) say(host, plan, LOADING);
const waiting = plan.exit && !asks ? win.setTimeout(() => say(host, plan, LOADING), QUIET) : null;
const found = await plan.load();
win.clearTimeout(waiting);
if (!plan.isWanted()) shell.dropNote(plan.part, plan);
else if (!found) await sayLost(host, plan, asks);
else {
shell.dropNote(plan.part);
plan.use(found, asks);
}
}
},
'src/analytics.js': ($out, $need, $part, $here) => {
Object.assign($out, { analyticsOff, createAnalytics });
const ANALYTICS_ID = 'G-29LLY9P226';
const DEBUG_PARAM = 'analytics';
const DEBUG_VALUE = 'debug';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const BOOT_FALLBACK_MS = 1500;
function nodeRuntime() {
return typeof process !== 'undefined' && Boolean(process.versions && process.versions.node);
}
function browserEnv() {
const win = typeof window === 'undefined' ? null : window;
return { win, doc: win && win.document, nav: win && win.navigator, loc: win && win.location, node: nodeRuntime() };
}
function isLocalHost(hostname) {
const host = String(hostname || '').toLowerCase();
return LOCAL_HOSTS.has(host) || host.endsWith('.local');
}
function debugRequested(loc) {
try {
return new URLSearchParams(loc.search).get(DEBUG_PARAM) === DEBUG_VALUE;
} catch {
return false;
}
}
function noBrowser(env) {
return Boolean(env.node || !env.win || !env.doc || !env.loc);
}
function notWeb(loc) {
return loc.protocol !== 'http:' && loc.protocol !== 'https:';
}
function analyticsOff(env, id = ANALYTICS_ID) {
if (!id) return 'no-id';
if (noBrowser(env)) return 'no-browser';
if (notWeb(env.loc)) return 'protocol';
if (isLocalHost(env.loc.hostname) && !debugRequested(env.loc)) return 'local-host';
return null;
}
function startClient(state, opened, client) {
const found = state.readEnv();
if (state.send || analyticsOff(found, state.id) !== null) return false;
try {
state.send = client.launch(found, { id: state.id, debug: debugRequested(found.loc), opened });
return true;
} catch {
return false;
}
}
function runWhenIdle(win, task) {
if (!win) return;
if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(task, { timeout: BOOT_FALLBACK_MS });
else win.setTimeout(task, BOOT_FALLBACK_MS);
}
function createAnalytics(readEnv = browserEnv, id = ANALYTICS_ID) {
const state = { readEnv, id, send: null };
return {
wanted: () => analyticsOff(readEnv(), id) === null,
start: (opened, client) => startClient(state, opened, client),
track: (name, params) => { if (state.send) state.send(name, params); },
whenIdle: (task) => runWhenIdle(readEnv().win, task),
};
}
const analytics = createAnalytics();
Object.assign($out, { ANALYTICS_ID, analytics });
},
},
parts: {"src/lock/boot.js":"src/lock/boot.a3ed77a0.js","src/world/index.js":"src/world/index.fb45429a.js","src/twists/index.js":"src/twists/index.ed8d6771.js","src/twists/zones/archive.js":"src/twists/zones/archive.e5d3d081.js","src/twists/zones/narrows.js":"src/twists/zones/narrows.863bdd5e.js","src/twists/zones/harbour.js":"src/twists/zones/harbour.e6398e44.js","src/twists/zones/stepwell.js":"src/twists/zones/stepwell.0f1cf386.js","src/twists/zones/night-line.js":"src/twists/zones/night-line.aba6d7dd.js","src/twists/zones/kernel.js":"src/twists/zones/kernel.5dae5244.js","src/music/index.js":"src/music/index.37bf1c6e.js","src/analytics-client.js":"src/analytics-client.d5c85dd6.js"},
root: new URL('../', import.meta.url).href,
});
need('src/main.js');
