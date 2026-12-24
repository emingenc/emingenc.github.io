export default {
'src/twists/zones/night-line.js': ($out, $need, $part, $here) => {
const { TRAIN } = $need('src/twists/boss/train.js');
const { WINDOW } = $need('src/twists/window.js');
const { TRAIN_LOOK, trainView } = $need('src/twists/view/bosses/train.js');
const { WINDOW_VIEW } = $need('src/twists/view/window.js');
const PLAY = {
twists: { window: WINDOW, train: TRAIN },
views: { window: WINDOW_VIEW, train: trainView(TRAIN.words) },
looks: { train: TRAIN_LOOK },
};
Object.assign($out, { PLAY });
},
'src/twists/view/window.js': ($out, $need, $part, $here) => {
const { halfOf, sideOf } = $need('src/core/geometry.js');
const { radiusOf } = $need('src/core/room/rules.js');
const { hold } = $need('src/view/cast/springs.js');
const { COLOURS, foeColour } = $need('src/view/palette.js');
const { line, paint, traceCircle, traceLine, traceShape } = $need('src/view/room/trace.js');
const { windowOf } = $need('src/twists/window.js');
const { createMemory, drawInside, rimmed } = $need('src/twists/view/signs.js');
const LIGHT = { alpha: 0.13, strip: 0.09, step: 0.2, strips: 2, line: 0.07, lineAlpha: 0.75 };
const NEXT = { alpha: 0.08, strip: 0, step: 0, strips: 0, line: 0.06, lineAlpha: 0.4 };
const BEAT = { every: 1.4, white: 0.3 };
const CUT = { reach: 2.2, width: 0.12 };
const HALVES = { seconds: 0.4, open: 0.2, gap: 0.5, far: 0.55, slide: 0.4, turn: 0.45, fall: 0.4, most: 3 };
const BLADE = { seconds: 0.16, long: 2.6, wide: 0.26 };
const HOOD = { wide: 0.62, waist: -0.1, shoulder: 0.5, high: -0.47, brow: 0.27, top: -0.68, tip: -0.75 };
const HEM = { low: 0.66, cut: 0.42, point: 0.31, middle: 0.7 };
const rightSide = [
[HOOD.brow, HOOD.top], [HOOD.shoulder, HOOD.high], [HOOD.wide, HOOD.waist], [HOOD.wide, HEM.low], [HEM.point, HEM.cut],
];
const mirrored = rightSide.map(([across, down]) => [-across, down]).reverse();
const GHOST = [[0, HOOD.tip], ...rightSide, [0, HEM.middle], ...mirrored];
const BODY = { dark: '#0b1020', tint: 0.5, rim: 0.14, cut: 0.11 };
const EYE = { apart: 0.22, high: -0.17, radius: 0.11 };
const EYES = [[-EYE.apart, EYE.high], [EYE.apart, EYE.high]];
const ON_CUT = 0.001;
const TRIANGLE = 3;
const SOUND = {
cut: { seconds: 0.08, volume: 0.5, highpass: 2600 },
note: { from: 1568, look: { seconds: 0.22, type: 'triangle', volume: 0.2 } },
click: { seconds: 0.025, volume: 0.2, highpass: 1800, to: 900 },
later: 0.08,
hum: { from: 220, look: { to: 90, seconds: 0.3, type: 'sine', volume: 0.14 } },
};
const SPARKS = { colour: COLOURS.ink, speed: 15, spread: 0.5, life: 0.35 };
const SPARK_COUNT = 7;
const memoryOf = createMemory(() => ({ used: false, looks: new Map(), slices: [] }));
function drawLight(ctx, room, { middle, colour, edge = colour, look }) {
const { width } = windowOf(room);
const downs = room.shape.map(([, down]) => down);
const [top, low] = [Math.min(...downs), Math.max(...downs)];
const [left, right] = [middle - width / 2, middle + width / 2];
drawInside(ctx, room.shape, () => {
ctx.fillStyle = colour;
ctx.globalAlpha = look.alpha;
ctx.fillRect(left, top, width, low - top);
ctx.globalAlpha = look.strip;
for (let i = 1; i <= look.strips; i += 1) {
ctx.fillRect(left, top, i * look.step, low - top);
ctx.fillRect(right - i * look.step, top, i * look.step, low - top);
}
for (const side of [left, right]) {
traceLine(ctx, [side, top], [side, low]);
line(ctx, { colour: edge, width: look.line, alpha: look.lineAlpha });
}
});
}
const calls = (pen, room) => !memoryOf(room).used && (pen.calm || pen.time % BEAT.every < BEAT.white);
function floor(pen, { room }) {
const shown = windowOf(room);
if (!shown || room.over) return;
drawLight(pen.ctx, room, {
middle: pen.calm ? shown.to : shown.x,
colour: COLOURS.ice, edge: calls(pen, room) ? COLOURS.ink : COLOURS.ice, look: LIGHT,
});
}
function aim({ ctx }, { room, preview }) {
if (preview.mark) drawLight(ctx, room, { middle: preview.mark.window, colour: COLOURS.ink, look: NEXT });
}
function drawCut(ctx, foe, { from, dir: [dirX, dirY] }) {
const along = (foe.x - from[0]) * dirX + (foe.y - from[1]) * dirY;
const reach = CUT.reach * radiusOf(foe);
const pointAt = (far) => [from[0] + dirX * far, from[1] + dirY * far];
traceLine(ctx, pointAt(along - reach), pointAt(along + reach));
rimmed(ctx, { colour: COLOURS.ink, width: CUT.width });
}
function drawFace(ctx, part, cut) {
const ends = part.filter((corner) => Math.abs(sideOf(cut, corner)) < ON_CUT);
if (ends.length < 2) return;
traceLine(ctx, ends[0], ends.at(-1));
line(ctx, { colour: COLOURS.ink, width: BODY.cut });
}
function drawHalf(ctx, { colour, cut }, side) {
const part = halfOf(GHOST, cut, side);
if (part.length < TRIANGLE) return;
traceShape(ctx, part);
paint(ctx, BODY.dark);
ctx.globalAlpha *= BODY.tint;
ctx.fillStyle = colour;
ctx.fill();
ctx.globalAlpha /= BODY.tint;
ctx.strokeStyle = colour;
ctx.lineWidth = BODY.rim;
ctx.stroke();
for (const eye of EYES.filter((at) => sideOf(cut, at) * side > 0)) {
traceCircle(ctx, eye, EYE.radius);
ctx.fillStyle = COLOURS.ink;
ctx.fill();
}
drawFace(ctx, part, cut);
}
function drawHalves(ctx, { at, dir, colour, age }) {
const open = 1 - (1 - hold(age / HALVES.open, 0, 1)) ** 2;
const fade = hold((HALVES.seconds - age) / (HALVES.seconds - HALVES.open), 0, 1);
const cut = { from: [0, 0], to: dir };
for (const side of [1, -1]) {
const gap = side * (HALVES.gap + HALVES.far * open);
const along = side * HALVES.slide * open;
ctx.save();
ctx.globalAlpha = fade;
ctx.translate(at[0] - dir[1] * gap + dir[0] * along, at[1] + dir[0] * gap + dir[1] * along + HALVES.fall * open * open);
ctx.rotate(side * HALVES.turn * open);
drawHalf(ctx, { colour, cut }, side);
ctx.restore();
}
}
function drawBlade(ctx, { at: [left, top], dir: [dirX, dirY], age }) {
if (age >= BLADE.seconds) return;
const done = age / BLADE.seconds;
const [long, wide] = [BLADE.long, BLADE.wide * (1 - done)];
traceShape(ctx, [
[left - dirX * long, top - dirY * long], [left - dirY * wide, top + dirX * wide],
[left + dirX * long, top + dirY * long], [left + dirY * wide, top - dirX * wide],
]);
paint(ctx, COLOURS.ink, 1 - done * done);
}
function drawSlices(pen, room) {
if (pen.calm) return;
for (const slice of memoryOf(room).slices) {
drawHalves(pen.ctx, slice);
drawBlade(pen.ctx, slice);
}
}
function over(pen, { room, preview }) {
if (!windowOf(room)) return;
drawSlices(pen, room);
for (const foe of preview?.slices ?? []) drawCut(pen.ctx, foe, preview.paths[0]);
}
function step(room, seconds) {
if (!windowOf(room)) return;
const memory = memoryOf(room);
for (const { id, key, boss } of room.foes) memory.looks.set(id, { colour: foeColour(key), boss });
for (const slice of memory.slices) slice.age += seconds;
memory.slices = memory.slices.filter(({ age }) => age < HALVES.seconds);
}
function hearSlice({ effects, sound }, room, event) {
const memory = memoryOf(room);
memory.used = true;
const at = [event.x, event.y];
const look = memory.looks.get(event.id);
if (look && !look.boss && !room.foes.some(({ id }) => id === event.id)) {
memory.slices.push({ at, dir: event.dir, colour: look.colour, age: 0 });
memory.slices.splice(0, memory.slices.length - HALVES.most);
}
const angle = Math.atan2(event.dir[1], event.dir[0]);
for (const dir of [angle, angle + Math.PI]) effects.burst(at, SPARK_COUNT, { ...SPARKS, dir });
sound.noise(SOUND.cut);
sound.tone(SOUND.note.from, SOUND.note.look);
}
function hearMove({ sound }, room) {
memoryOf(room).used = true;
for (const delay of [0, SOUND.later]) sound.noise({ ...SOUND.click, delay });
sound.tone(SOUND.hum.from, SOUND.hum.look);
}
function hear(scene, event) {
const { room } = scene.layer;
if (!windowOf(room)) return;
if (event.type === 'slice') hearSlice(scene, room, event);
if (event.type === 'cut' && event.mark) hearMove(scene, room);
}
const WINDOW_VIEW = { floor, aim, over, step, hear };
Object.assign($out, { WINDOW_VIEW });
},
'src/twists/window.js': ($out, $need, $part, $here) => {
Object.assign($out, { inWindow });
const { foeIsOpen } = $need('src/core/room/rules.js');
const { PLAIN } = $need('src/core/room/twists.js');
const { sidesOf } = $need('src/twists/sides.js');
const WIDTH = 2.6;
const CROSSING = 0.25;
const OVER_SIDE = 0.6;
const HALF = 0.5;
const SMALL_MOVE = 0.5;
const DRIFT = 0.8;
function held(room, wanted) {
const [left, right] = sidesOf(room);
const inset = (HALF - OVER_SIDE) * room.band.width;
return Math.max(left + inset, Math.min(right - inset, wanted));
}
function create(room) {
if (!room.band) return null;
room.band = { ...room.band, rate: 0, width: room.spec.plan?.width ?? WIDTH };
const to = held(room, room.hero.x);
room.band.x = to;
return { to };
}
function step(room, seconds) {
if (!room.band) return;
const [left, right] = sidesOf(room);
const most = ((right - left) / CROSSING) * seconds;
room.band.x += Math.max(-most, Math.min(most, room.own.to - room.band.x));
}
function landing(room, paths) {
const plain = PLAIN.landing(room, paths);
if (!room.band) return plain;
const [landed] = paths[0].to;
const to = held(room, landed);
const mark = Math.abs(to - room.own.to) > SMALL_MOVE ? { window: to, from: room.own.to } : null;
return { ...plain, patch: { ...plain.patch, own: { ...room.own, to } }, mark };
}
function inWindow(room, foe) {
return Boolean(room.band) && Math.abs(foe.x - room.own.to) < room.band.width / 2 + (room.dash ? DRIFT : 0);
}
const slices = (room, foe) => inWindow(room, foe) && foeIsOpen(room, foe);
const windowOf = ({ band, own }) => (band ? { x: band.x, to: own.to, width: band.width } : null);
const isOneGone = ({ spec, foes, stock }) => foes.length + stock.length < spec.foes.length;
const WINDOW = {
...PLAIN,
name: 'window',
instead: 'band',
words: { title: 'THE WINDOW FOLLOWS YOU', line: 'INSIDE IT YOUR LINE CUTS GHOSTS' },
advice: (room) => (isOneGone(room) ? 'OUTSIDE IT A GHOST STILL HURTS YOU' : null),
ground: { ...PLAIN.ground, rows: 2 },
create,
step,
landing,
slices,
};
Object.assign($out, { windowOf, WINDOW });
},
'src/twists/sides.js': ($out, $need, $part, $here) => {
Object.assign($out, { sidesOf });
function sidesOf({ shape }) {
const across = shape.map(([left]) => left);
return [Math.min(...across), Math.max(...across)];
}
},
'src/twists/view/bosses/train.js': ($out, $need, $part, $here) => {
Object.assign($out, { trainPose, drawGhostTrain });
const { sizeOf } = $need('src/core/room.js');
const { createSpring, follow, hold, smooth } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { addLine, line, paint, traceCircle, traceShape } = $need('src/view/room/trace.js');
const { windOf } = $need('src/twists/strike.js');
const { bossIn } = $need('src/twists/boss/boss.js');
const { numberLists, numbers } = $need('src/twists/numbers.js');
const { bossLook, bossShown, drawPart, withBoss } = $need('src/twists/view/boss.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { createMemory, drawPlate, rimmed } = $need('src/twists/view/signs.js');
const { WINDOW_VIEW } = $need('src/twists/view/window.js');
const { withStrike } = $need('src/twists/view/strike.js');
const LEAN = { drive: 0.09, back: 0.16, punch: 0.2, shift: 0.45, jerk: 0.75, seconds: 0.45, pivot: 1.3 };
const RATTLE = { high: 0.045, rate: 9 };
const CAR = { step: 0.72, rise: 0.42, shrink: 0.07, edge: 0.1 };
const START = { train: { side: 0.1, up: 0 }, spider: { side: 1, up: 0.25 } };
const SIDE = { out: 0.9, least: 0.12 };
const APART = { side: 0.32, up: 0.18 };
const TAIL = { late: 6, keep: 40, rate: 7, turn: 0.2 };
const SHELL = numberLists('-0.9 -1, -0.64 -1.28, 0.64 -1.28, 0.9 -1, 0.9 0.95, -0.9 0.95');
const HALF_CAR = Math.max(...SHELL.map(([across]) => across));
const PANES = numberLists('-0.72 -0.86 0.36 0.42, -0.18 -0.86 0.36 0.42, 0.36 -0.86 0.36 0.42');
const WHEELS = numberLists('-0.72 0.95 0.42 0.24, 0.3 0.95 0.42 0.24');
const PAINT = { face: '#1d4a37', far: '#163a2c', edge: '#58b877', lamp: '#ffc94a', wheel: '#58b877' };
const TEAR = { seconds: 0.7, far: 3.4, lift: 2.4, fall: 3, turn: 2.6, shrink: 0.55 };
const SPARKS = [{ colour: COLOURS.ink, speed: 12, life: 0.4 }, { colour: PAINT.lamp, speed: 8, life: 0.55 }];
const SPARK_COUNT = 12;
const CLANK = { seconds: 0.16, volume: 0.5, highpass: 900, to: 2400 };
const KNOCK = { from: 196, look: { to: 72, seconds: 0.18, type: 'square', volume: 0.14 } };
const WHISTLE = { notes: numbers('784 988'), look: { seconds: 0.28, type: 'triangle', volume: 0.09, delay: 0.12 } };
const STEAM = { top: -1.5, rest: { count: 3, rate: 0.55, drift: 0.5 }, run: { count: 5, rate: 1.7, drift: 2.2 } };
const PUFF = { rise: 1.15, small: 0.17, grow: 0.27, alpha: 0.3 };
const GHOST = { from: 0.45, long: 7, high: 0.66, edge: 0.16, lamp: 0.24, car: 2.5, gap: 0.22, back: 2.4 };
const FRONT = numberLists('0 0.35, -0.35 -0.3, -0.9 -0.45, -1.05 -1, -2.4 -1, -2.4 1, -0.55 1');
const WINDOWS = { wide: 0.45, high: 0.55, top: -0.6, at: numbers('0.35 1.15 1.9') };
const SPEED = { rows: numbers('-1.3 -0.1 1.3'), start: 2.6, long: 2.4, width: 0.1, alpha: 0.6 };
const sideOf = (value, otherwise = 1) => (Math.abs(value) > TAIL.turn ? Math.sign(value) : otherwise);
const aimedWays = createMemory(() => ({ way: 1 }));
function strikeWay(rig) {
const kept = aimedWays(rig);
const parts = rig.room.own.strike?.parts;
if (parts) kept.way = Math.sign(parts[0].way[0]) || kept.way;
return kept.way;
}
function trainPose(rig) {
const { wind, past } = windOf(rig.room);
const way = strikeWay(rig);
const punch = rig.calm ? 0 : (1 - hold(past / LEAN.seconds, 0, 1)) ** 2;
const rattle = rig.calm ? 0 : RATTLE.high * Math.abs(Math.sin(rig.time * RATTLE.rate));
const back = smooth(wind);
return {
angle: rig.lookX.value * LEAN.drive + way * (LEAN.punch * punch - LEAN.back * back),
shift: [way * (LEAN.jerk * punch - LEAN.shift * back), -rattle],
};
}
function moved([left, top], { angle, shift }) {
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
const low = top - LEAN.pivot;
return [left * cos - low * sin + shift[0], left * sin + low * cos + LEAN.pivot + shift[1]];
}
function inPose(ctx, rig, { draw, unit = 1 }) {
const { angle, shift } = trainPose(rig);
ctx.save();
ctx.translate(shift[0] * unit, (shift[1] + LEAN.pivot) * unit);
ctx.rotate(angle);
ctx.translate(0, -LEAN.pivot * unit);
draw();
ctx.restore();
}
const LOOK = bossLook('train', {
draw: (ctx, picture) => {
const whole = [0, 0, picture.image.width, picture.image.height];
inPose(ctx, picture.rig, { draw: () => drawPart(ctx, picture, whole) });
},
eyes: (rig, eyes) => eyes.map((eye) => eye.map((point) => moved(point, trainPose(rig)))),
});
const bodyPose = (ctx, rig, draw) => inPose(ctx, rig, { draw: () => draw(ctx, rig), unit: 1 / sizeOf(rig.foe) });
const TRAIN_LOOK = {
...LOOK,
trace: (ctx, rig) => bodyPose(ctx, rig, LOOK.trace),
flash: (ctx, rig) => bodyPose(ctx, rig, LOOK.flash),
};
const memoryOf = createMemory(() => ({ trail: [], swing: createSpring(1), way: 1, places: [], torn: null }));
function record(memory, room, seconds) {
const boss = bossIn(room);
if (!boss) return;
memory.way = sideOf(boss.dx, memory.way);
const side = follow(memory.swing, -memory.way, { rate: TAIL.rate, seconds });
memory.trail.push({ at: [boss.x, boss.y], side });
if (memory.trail.length > TAIL.keep) memory.trail.shift();
}
function lateOf(memory, pen, i) {
const { trail } = memory;
if (pen.calm || !trail.length) return { lag: [0, 0], side: -memory.way };
const now = trail.at(-1);
const then = trail[Math.max(0, trail.length - 1 - i * TAIL.late)];
return { lag: [then.at[0] - now.at[0], then.at[1] - now.at[1]], side: then.side };
}
function stepFor(room, { shown, side, count, start }) {
const across = room.shape.map(([right]) => right);
const free = side > 0 ? Math.max(...across) + SIDE.out - shown[0] : shown[0] - Math.min(...across) + SIDE.out;
const wide = hold((free - HALF_CAR - start) / count, SIDE.least, CAR.step);
return [wide, Math.sqrt(CAR.step ** 2 + CAR.rise ** 2 - wide ** 2)];
}
function placesOf(pen, room, { shown, count, doomed }) {
const memory = memoryOf(room);
const start = room.spec.twist === 'train' ? START.train : START.spider;
return Array.from({ length: count }, (_, index) => {
const i = index + 1;
const { lag, side } = lateOf(memory, pen, i);
const [wide, high] = stepFor(room, { shown, side: Math.sign(side) || 1, count, start: start.side });
const apart = doomed && i === count ? APART : { side: 0, up: 0 };
const at = [
shown[0] + lag[0] + side * (start.side + wide * i + apart.side),
shown[1] + lag[1] - start.up - high * i - apart.up,
];
return { at, size: 1 - CAR.shrink * i };
});
}
function rects(ctx, { at, size }, { boxes, colour }) {
ctx.beginPath();
for (const [left, top, wide, high] of boxes) ctx.rect(at[0] + left * size, at[1] + top * size, wide * size, high * size);
paint(ctx, colour);
}
function drawCar(ctx, place, { face, edge, lamp }) {
const { at, size } = place;
rects(ctx, place, { boxes: WHEELS, colour: PAINT.wheel });
traceShape(ctx, SHELL.map(([left, top]) => [at[0] + left * size, at[1] + top * size]));
rimmed(ctx, { colour: edge, width: CAR.edge });
paint(ctx, face);
rects(ctx, place, { boxes: PANES, colour: lamp });
}
const paintOf = (index) => ({ face: index % 2 ? PAINT.far : PAINT.face, edge: PAINT.edge, lamp: PAINT.lamp });
const DOOMED = { face: COLOURS.ink, edge: COLOURS.ink, lamp: PAINT.lamp };
function drawCars(pen, room, { shown, preview }) {
const count = room.own.cars - 1;
const doomed = Boolean(preview) && preview.after.own.cars < room.own.cars;
const places = placesOf(pen, room, { shown, count, doomed });
memoryOf(room).places = places;
for (let i = places.length - 1; i >= 0; i -= 1) {
drawCar(pen.ctx, places[i], doomed && i === count - 1 ? DOOMED : paintOf(i));
}
}
function drawSteam(pen, room, shown) {
const kind = room.own.shaken ? STEAM.run : STEAM.rest;
const way = memoryOf(room).way;
for (let i = 0; i < kind.count; i += 1) {
const age = (pen.time * kind.rate + i / kind.count) % 1;
const at = [shown[0] - way * age * kind.drift, shown[1] + STEAM.top - age * PUFF.rise];
traceCircle(pen.ctx, at, PUFF.small + PUFF.grow * age);
paint(pen.ctx, COLOURS.ink, PUFF.alpha * (1 - age));
}
}
function floor(pen, { room, preview }) {
const shown = bossShown(pen, room);
if (!shown || room.over) return;
if (room.spec.twist === 'train') drawSteam(pen, room, shown);
drawCars(pen, room, { shown, preview });
}
function drawTorn(pen, room) {
const { torn } = memoryOf(room);
if (!torn || pen.calm) return;
const done = torn.age / TEAR.seconds;
const size = torn.size * hold((1 - done) / (1 - TEAR.shrink), 0, 1);
const { ctx } = pen;
ctx.save();
ctx.translate(torn.at[0] + torn.side * TEAR.far * done, torn.at[1] - TEAR.lift * done + TEAR.fall * done * done);
ctx.rotate(torn.side * TEAR.turn * done);
drawCar(ctx, { at: [0, 0], size }, DOOMED);
ctx.restore();
}
function step(room, seconds) {
const memory = memoryOf(room);
record(memory, room, seconds);
if (!memory.torn) return;
memory.torn.age += seconds;
if (memory.torn.age >= TEAR.seconds) memory.torn = null;
}
function soundTear(sound) {
sound.noise(CLANK);
sound.tone(KNOCK.from, KNOCK.look);
for (const note of WHISTLE.notes) sound.tone(note, WHISTLE.look);
}
function hear({ sound, effects, layer: { room } }, event) {
if (event.type !== 'car') return;
const memory = memoryOf(room);
const place = memory.places[event.left - 1];
soundTear(sound);
if (!place) return;
memory.torn = { ...place, side: Math.sign(place.at[0] - event.x) || 1, age: 0 };
for (const look of SPARKS) effects.burst(place.at, SPARK_COUNT, look);
}
const TAIL_VIEW = { step, floor, over: (pen, { room }) => drawTorn(pen, room), hear };
function drawGhostCars(ctx, { tip, high }) {
const ends = [1, 2].map((i) => tip - GHOST.back - i * (GHOST.car + GHOST.gap));
ctx.beginPath();
for (const left of ends) ctx.rect(left, -high, GHOST.car, 2 * high);
rimmed(ctx, { colour: COLOURS.red, width: GHOST.edge });
paint(ctx, COLOURS.wall);
ctx.beginPath();
for (const left of ends) {
for (const at of WINDOWS.at) ctx.rect(left + at, WINDOWS.top * high, WINDOWS.wide, WINDOWS.high * high);
}
paint(ctx, COLOURS.red);
}
function drawSpeed(ctx, { tip, half }) {
ctx.beginPath();
for (const row of SPEED.rows) {
const start = tip - GHOST.back - SPEED.start - Math.abs(row);
addLine(ctx, [start, row * half * GHOST.high], [start - SPEED.long, row * half * GHOST.high]);
}
line(ctx, { colour: COLOURS.red, width: SPEED.width, alpha: SPEED.alpha });
}
function drawGhostTrain({ ctx }, { deep, half, way, done }) {
const high = half * GHOST.high;
const tip = deep * GHOST.from + (deep * (1 - GHOST.from) + GHOST.long) * done;
ctx.save();
if (way[0] < 0) ctx.scale(1, -1);
drawSpeed(ctx, { tip, half });
drawGhostCars(ctx, { tip, high });
drawPlate(ctx, FRONT.map(([left, top]) => [tip + left, top * high]), { face: COLOURS.wall, edge: COLOURS.red, width: GHOST.edge });
traceCircle(ctx, [tip - GHOST.lamp, 0], GHOST.lamp);
paint(ctx, COLOURS.red);
ctx.restore();
}
const trainView = ({ title }) => withBoss(withStrike(inTurn(WINDOW_VIEW, TAIL_VIEW), { drawThing: drawGhostTrain }), { title });
Object.assign($out, { TRAIN_LOOK, trainView });
},
'src/twists/boss/train.js': ($out, $need, $part, $here) => {
const { take } = $need('src/core/room/burst.js');
const { radiusOf, speedFactor } = $need('src/core/room/rules.js');
const { closestPass } = $need('src/core/room/way.js');
const { setFree } = $need('src/twists/pace.js');
const { WINDOW, inWindow, windowOf } = $need('src/twists/window.js');
const { bossIn, bossOf, laneOf } = $need('src/twists/boss/boss.js');
const CARS = 3;
const RUN = { seconds: 0.9, speed: 6.5 };
const trainOf = ({ own: { cars, shaken } }) => ({ cars, shaken });
const sideOf = (from, to) => (to < from ? -1 : 1);
const isLast = ({ own }) => own.cars === 1;
const canBeCut = (room, boss) => !room.own.shaken && inWindow(room, boss);
const withoutCar = ({ own }) => ({ cars: own.cars - 1, shaken: RUN.seconds });
function slice(room, foe) {
if (!foe.boss || isLast(room)) {
take(room, foe);
return;
}
room.own = { ...room.own, ...withoutCar(room) };
room.events.push({ type: 'car', x: foe.x, y: foe.y, left: room.own.cars });
}
function landing(room, paths) {
const plain = WINDOW.landing(room, paths);
const boss = bossIn(room);
const isCut = boss && !isLast(room) && TRAIN.slices(room, boss)
&& paths.some((path) => closestPass(room, path, boss) < radiusOf(boss));
return isCut ? { ...plain, patch: { ...plain.patch, own: { ...plain.patch.own, ...withoutCar(room) } } } : plain;
}
function run(room, boss) {
const way = sideOf(windowOf(room).to, boss.x);
const factor = speedFactor(room, { ...boss, pace: 1 }) * boss.speed * room.heat;
if (Math.abs(boss.dx) < 1) boss.dx = way;
Object.assign(boss, { dy: 0, pace: RUN.speed / factor });
}
function step(room, seconds) {
const boss = bossIn(room);
if (!boss || !room.own.shaken) return;
const shaken = Math.max(0, room.own.shaken - seconds);
room.own = { ...room.own, shaken };
if (shaken) run(room, boss);
else setFree(room, boss);
}
const TRAIN = bossOf(WINDOW, {
name: 'train',
words: { title: 'THE NIGHT TRAIN', line: 'CUT IT IN YOUR WINDOW, CAR BY CAR' },
advice: (room) => (isLast(room) ? 'ONE CAR LEFT. CUT IT AGAIN.' : null),
state: ({ spec }) => ({ cars: spec.plan?.cars ?? CARS, shaken: 0 }),
opens: (room, boss) => isLast(room) && canBeCut(room, boss),
slices: (room, foe) => (foe.boss ? canBeCut(room, foe) : WINDOW.slices(room, foe)),
fells: (room, foe) => !foe.boss || isLast(room),
slice,
landing,
isDriven: ({ own }) => own.shaken > 0,
step,
partsOf: (room) => laneOf(room, [sideOf(bossIn(room)?.x ?? 0, room.hero.x), 0]),
});
Object.assign($out, { trainOf, TRAIN });
},
};
