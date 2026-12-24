import { sizeOf } from '../../core/room.js';
import { createSpring, follow } from '../../view/cast/springs.js';
import { COLOURS, sectorColour } from '../../view/palette.js';
import { TURN, paint, traceShape, line } from '../../view/room/trace.js';
import { bossIn } from '../boss/boss.js';
import { numberLists, numbers } from '../numbers.js';
import { inTurn } from './in-turn.js';
import { createMemory } from './signs.js';
const FOLDER = new URL('../../../assets/bosses/', import.meta.url);
const HIGH = 2.9;
const SPIDER_WIDE = 4.2;
const PAD = 14;
const FIRM = 0.82;
const BREATH = { deep: 0.022, rate: 2.4 };
const EYE = { dim: '#5a1c2a', bright: '#ff7a7a', halo: 0.2, haloAlpha: 0.45, core: 0.42 };
const DISC_STEPS = 12;
const mirrorOf = (points, wide) => points.map(([left, top]) => [wide - left, top]).reverse();
const bothSides = (points, wide) => [...points, ...mirrorOf(points, wide)];
const discOf = (text) => {
const [left, top, radius] = numbers(text);
return Array.from({ length: DISC_STEPS }, (_, i) => {
const angle = (i / DISC_STEPS) * TURN;
return [left + Math.cos(angle) * radius, top + Math.sin(angle) * radius];
});
};
const boxOf = (text) => {
const [left, top, right, low] = numbers(text);
return [[left, top], [right, top], [right, low], [left, low]];
};
const PICTURES = {
keeper: {
sector: 0, size: numbers('232 320'),
side: numberLists('116 1, 170 14, 214 85, 231 125, 231 170, 212 232, 170 295, 130 319'),
eyes: (wide) => {
const left = discOf('63 147 18');
return [left, mirrorOf(left, wide)];
},
},
jaws: {
sector: 1, size: numbers('254 320'), halves: 2,
side: numberLists('165 1, 232 58, 254 170, 232 250, 165 318'),
eyes: (wide) => {
const left = numberLists('62 137, 86 147, 85 154, 71 156, 63 148');
return [left, mirrorOf(left, wide)];
},
},
tower: {
sector: 2, size: numbers('220 320'),
side: numberLists('110 1, 195 22, 214 190, 195 295, 110 319'),
eyes: (wide) => {
const left = numberLists('36 135, 85 144, 83 149, 41 141');
return [left, mirrorOf(left, wide)];
},
},
moth: {
sector: 3, size: numbers('320 307'),
side: numberLists('160 30, 215 1, 318 1, 285 140, 265 192, 290 236, 225 306, 160 285'),
eyes: (wide) => {
const left = numberLists('72 132, 86 140, 101 147, 116 146, 130 150, 128 153, 112 152, 96 153, 83 147');
return [left, mirrorOf(left, wide)];
},
},
train: {
sector: 4, size: numbers('222 320'),
side: numberLists('111 1, 175 30, 215 65, 218 245, 190 292, 111 319'),
eyes: () => ['32 77 45 99', '59 77 78 99', '84 77 104 99', '118 77 138 99', '144 77 164 99', '177 77 190 99'].map(boxOf),
},
spider: {
sector: 5, size: numbers('320 249'), firm: 0.55,
side: numberLists('160 80, 280 1, 319 130, 295 245, 240 165, 160 175'),
eyes: () => [discOf('160 101 18')],
},
};
function measure(name) {
const { size: [wide, tall], side, eyes, sector, firm = FIRM, halves = 1 } = PICTURES[name];
const unit = name === 'spider' ? SPIDER_WIDE / wide : HIGH / tall;
const place = ([left, top]) => [(left - wide / 2) * unit, (top - tall / 2) * unit];
return {
firm, unit, colour: sectorColour(sector), high: (tall + 2 * PAD) * unit, wide: (wide + 2 * PAD * halves) * unit,
outline: bothSides(side, wide).map(place), eyes: eyes(wide).map((eye) => eye.map(place)),
};
}
function inPicture(ctx, rig, draw) {
const unit = 1 / sizeOf(rig.foe);
const breath = rig.calm ? 0 : BREATH.deep * Math.sin(rig.time * BREATH.rate);
ctx.save();
ctx.scale(unit * (1 - breath), unit * (1 + breath));
draw();
ctx.restore();
}
const towards = (points, share) => {
const middle = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
return points.map((point) => point.map((value, axis) => middle[axis] + (value - middle[axis]) * share));
};
function drawBright(ctx, eye, alpha) {
traceShape(ctx, eye);
line(ctx, { colour: COLOURS.red, width: EYE.halo, alpha: alpha * EYE.haloAlpha });
paint(ctx, EYE.bright, alpha);
traceShape(ctx, towards(eye, EYE.core));
paint(ctx, COLOURS.ink, alpha);
}
function drawDim(ctx, eye, alpha) {
traceShape(ctx, eye);
paint(ctx, EYE.dim, alpha);
}
const isHidden = ({ room, foe }) => room.spec.dark && foe.seen <= 0;
function showEyes(ctx, rig, eyes) {
const alpha = ctx.globalAlpha;
const drawEye = rig.states.shielded && !isHidden(rig) ? drawDim : drawBright;
inPicture(ctx, rig, () => {
for (const eye of eyes) drawEye(ctx, eye, alpha);
});
ctx.globalAlpha = alpha;
}
async function fetchPicture(name) {
const answer = await fetch(new URL(`${name}.webp`, FOLDER));
if (!answer.ok) throw new Error(`The boss ${name} did not load: ${answer.status}`);
return createImageBitmap(await answer.blob());
}
const plainPicture = (ctx, { image, wide, high }) => ctx.drawImage(image, -wide / 2, -high / 2, wide, high);
export function drawPart(ctx, { image, unit, wide, high }, [left, top, width, height]) {
ctx.drawImage(image, left, top, width, height, left * unit - wide / 2, top * unit - high / 2, width * unit, height * unit);
}
function createPicture(name) {
const kept = { image: null, asked: false };
const use = (image) => { Object.assign(kept, { image, asked: true }); };
const load = async () => {
if (kept.asked || !globalThis.createImageBitmap) return;
kept.asked = true;
try {
use(await fetchPicture(name));
} catch (error) {
kept.asked = false;
console.warn(error);
}
};
return { kept, use, load };
}
function outlineOf(rig, { outline, firm }) {
const unit = firm / sizeOf(rig.foe);
return outline.map(([left, top]) => [left * unit, top * unit]);
}
const traceBody = (ctx, rig, { outline }) => inPicture(ctx, rig, () => traceShape(ctx, outline));
function flash(ctx, rig, shapes) {
traceBody(ctx, rig, shapes);
ctx.fill();
}
const sameEyes = (rig, eyes) => eyes;
export function bossLook(name, { draw = plainPicture, eyes = sameEyes } = {}) {
const shapes = measure(name);
const picture = createPicture(name);
const { high, wide, unit, colour } = shapes;
return {
name, colour, load: picture.load, use: picture.use, ready: () => picture.kept.image !== null,
trace: (ctx, rig) => traceBody(ctx, rig, shapes),
outline: (rig) => outlineOf(rig, shapes),
wear: (ctx, rig) => inPicture(ctx, rig, () => draw(ctx, { image: picture.kept.image, rig, unit, wide, high })),
flash: (ctx, rig) => flash(ctx, rig, shapes),
face: {
top: shapes.eyes[0][0][1] / HIGH, size: 1, hole: false,
eyes: (ctx, rig) => showEyes(ctx, rig, eyes(rig, shapes.eyes)),
},
};
}
export function bodySpring(goalOf, motion) {
const memoryOf = createMemory((rig) => ({ time: rig.time, spring: createSpring(goalOf(rig)) }));
return (rig) => {
const { spring, time } = memoryOf(rig);
memoryOf(rig).time = rig.time;
const goal = goalOf(rig);
if (rig.calm) return Object.assign(spring, { value: goal, speed: 0 }).value;
return follow(spring, goal, { ...motion, seconds: rig.time - time });
};
}
export function bossShown({ bodies }, room) {
const body = bodies.foes.get(bossIn(room));
return !body || body.arriving() ? null : body.pose().shown;
}
const LANDING = { seconds: 0.35, low: 1.2, flat: 0.36, from: 1.2, grow: 1.6, width: 0.1 };
function drawLanding(pen, foe) {
const done = pen.bodies.foes.get(foe).landed() / LANDING.seconds;
if (done < 0 || done >= 1) return;
const radius = LANDING.from + LANDING.grow * (1 - (1 - done) ** 2);
pen.ctx.beginPath();
pen.ctx.ellipse(foe.x, foe.y + LANDING.low, radius, radius * LANDING.flat, 0, 0, TURN);
line(pen.ctx, { colour: COLOURS.ink, width: LANDING.width, alpha: 1 - done });
}
function drawArrival(pen, room) {
if (pen.calm) return;
for (const foe of room.foes) if (foe.boss) drawLanding(pen, foe);
}
const NOTE = { from: 98, to: 49, seconds: 0.7, type: 'triangle', volume: 0.22, delay: 0.7 };
const END = {
stop: 0.05, stops: numbers('0.07 0.15'), kick: 9, quiet: 0.15, size: 1.1,
ring: { radius: 4, seconds: 0.45, colour: COLOURS.ink, width: 0.12 },
sparks: { count: 28, speed: 18, life: 0.6, size: 0.18 },
glints: { count: 8, speed: 11, colour: COLOURS.ink },
boom: { seconds: 0.9, volume: 0.6, highpass: 40, lowpass: 3000, to: 90 },
toll: { seconds: 0.9, type: 'sawtooth', volume: 0.14, to: 41 },
low: 110,
reach: { up: 2.4, down: 2.4, side: 2.4 },
};
const ENDS = { one: { flees: 'FLEES', down: 'IS DOWN' }, many: { flees: 'FLEE', down: 'ARE DOWN' } };
function sayDown({ scene, at }, { title, many }) {
const { flees, down } = many ? ENDS.many : ENDS.one;
scene.say(at, { text: `${title} ${scene.layer.last ? down : flees}`, size: END.size, reach: END.reach, rank: Infinity });
}
function startEnd(scene, { x, y }, words) {
const { effects, sound, colour } = scene;
const down = { scene, at: [x, y], age: 0, quiet: 0, stopped: 0, told: false };
effects.freeze(END.stop);
effects.kick([0, 1], END.kick);
effects.burst(down.at, END.sparks.count, { ...END.sparks, colour });
effects.burst(down.at, END.glints.count, END.glints);
effects.ring(down.at, END.ring);
sound.noise(END.boom);
sound.tone(END.low, END.toll);
sayDown(down, words);
return down;
}
function stopAgain(down) {
const next = END.stops[down.stopped];
if (next === undefined || down.age < next) return;
down.stopped += 1;
if (!down.scene.calm) down.scene.effects.freeze(END.stop);
}
function stepEnd({ down }, room, { seconds, words }) {
if (!down) return;
down.age += seconds;
down.quiet += seconds;
stopAgain(down);
if (down.told || room.foes.length || down.quiet < END.quiet) return;
down.told = true;
sayDown(down, words);
}
function hearBoss(memory, scene, { event, words }) {
if (event.type === 'enter') scene.sound.tone(NOTE.from, NOTE);
if (event.type !== 'burst') return;
if (event.boss) memory.down = startEnd(scene, event, words);
else if (memory.down) memory.down.quiet = 0;
}
export function withBoss(view, words) {
const memoryOf = createMemory(() => ({ down: null }));
return inTurn(view, {
step: (room, seconds) => stepEnd(memoryOf(room), room, { seconds, words }),
floor: (pen, { room }) => drawArrival(pen, room),
hear: (scene, event) => hearBoss(memoryOf(scene.layer.room), scene, { event, words }),
});
}
