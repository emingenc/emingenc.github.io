import { createSpring, follow, hold } from '../cast/springs.js';
import { CLICK } from './board-open.js';
export const HUD_SECONDS = {
fall: 0.55, fill: 0.45, stagger: 0.06, pop: 0.3, slide: 0.25, pulse: 0.4, roll: 0.35, nextDigit: 0.08,
refill: 0.4, layerWords: 2.6, healedWords: 2.6,
};
const DOT_SPRING = { rate: 16, damping: 0.65 };
const ROLL_END = HUD_SECONDS.roll + HUD_SECONDS.nextDigit;
const aliveIn = (room) => new Set(room.foes.map((foe) => foe.id));
const waitingIn = (room) => new Set(room.stock.map((foe) => foe.id));
function showsRow({ mode, flight }) {
return mode === 'room' || (mode === 'flight' && flight.kind === 'deeper');
}
function adopt(row, layer) {
const { room } = layer;
Object.assign(row, { layer, room, hearts: room.hearts, alive: aliveIn(room), waiting: waitingIn(room), live: layer.index, since: 0 });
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
if (layer.room.hearts !== row.hearts) loseHearts(row, layer.room.hearts);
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
export function createHudMotion(calm) {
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
export const isCounted = ({ shown, first, age }) => shown > 0 && !(first && age < 0);
export const isRolling = (count) => count.age < ROLL_END;
