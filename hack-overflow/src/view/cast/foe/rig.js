import { roomById } from '../../../core/levels.js';
import { speedFactor } from '../../../core/room.js';
import { createSpring, follow, hold, mix, smooth } from '../springs.js';
import { lookFor } from './kinds.js';
import { pressBy, pressPoint } from './press.js';
import { GAPS, TAILS, TIP } from './robe.js';
import { createStates, shiftOf, stepStates } from './states.js';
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
export function createRig(room, foe) {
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
export const leanOf = ({ lean }) => hold(lean.value, -LEAN.most, LEAN.most);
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
export const landedOf = ({ foe, time }) => (foe.boss ? time - ARRIVE.wait - ARRIVE.seconds : -1);
const risenOf = ({ foe, time }) => (foe.boss ? 1 : smooth((time - foe.id * RISE.apart) / RISE.seconds));
export function stepRig(rig, seconds, { calm, waits }) {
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
export const placeOf = (rig, point) => inRoom(rig, fromPlace(rig, point));
export function poseOf(rig) {
const { foe, along, across, normal, open, risen, lookX, lookY, states } = rig;
return {
at: [foe.x, foe.y], shown: inRoom(rig, shiftOf(rig, pointOf())), size: states.size, lean: leanOf(rig),
scale: { along, across, axis: [...normal] }, tip: placeOf(rig, rig.tip), hem: rig.tails.map((point) => placeOf(rig, point)),
outline: outlineOf(rig).map((point) => placeOf(rig, point)), eyes: { open, look: [lookX.value, lookY.value] },
fold: states.fold.value, lunge: states.lunge, risen,
};
}
