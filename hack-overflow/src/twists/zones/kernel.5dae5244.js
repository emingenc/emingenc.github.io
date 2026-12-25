export default {
'src/twists/zones/kernel.js': ($out, $need, $part, $here) => {
const { JAWS } = $need('src/twists/boss/jaws.js');
const { KEEPER } = $need('src/twists/boss/keeper.js');
const { MOTH } = $need('src/twists/boss/moth.js');
const { TOWER } = $need('src/twists/boss/tower.js');
const { TRAIN } = $need('src/twists/boss/train.js');
const { guardLook, guardShow } = $need('src/twists/view/bosses/guard.js');
const { JAWS_LOOK, jawsView } = $need('src/twists/view/bosses/jaws.js');
const { KEEPER_LOOK, keeperView } = $need('src/twists/view/bosses/keeper.js');
const { MOTH_LOOK, mothView } = $need('src/twists/view/bosses/moth.js');
const { TOWER_LOOK, towerView } = $need('src/twists/view/bosses/tower.js');
const { TRAIN_LOOK, trainView } = $need('src/twists/view/bosses/train.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const GUARD = { title: 'THE LAST GUARD' };
const RULES = [
[KEEPER, keeperView, KEEPER_LOOK], [JAWS, jawsView, JAWS_LOOK], [TOWER, towerView, TOWER_LOOK], [MOTH, mothView, MOTH_LOOK],
[TRAIN, trainView, TRAIN_LOOK],
];
const nameOf = (boss) => `guard-${boss.name}`;
const guards = (valueOf) => Object.fromEntries(RULES.map(([boss, view, mask]) => [nameOf(boss), valueOf(boss, view, mask)]));
const guardOf = (boss) => ({ ...boss, name: nameOf(boss), words: { ...GUARD, line: boss.words.line } });
const PLAY = {
twists: guards(guardOf),
views: guards((boss, view) => inTurn(view(GUARD), guardShow())),
looks: guards((boss, view, mask) => guardLook(mask)),
};
Object.assign($out, { PLAY });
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
'src/twists/view/bosses/tower.js': ($out, $need, $part, $here) => {
Object.assign($out, { towerThing });
const { hold, mix } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { TURN, addLine, line, paint } = $need('src/view/room/trace.js');
const { loadOf } = $need('src/twists/boss/tower.js');
const { windOf } = $need('src/twists/strike.js');
const { numbers } = $need('src/twists/numbers.js');
const { bodySpring, bossLook, bossShown, drawPart, withBoss } = $need('src/twists/view/boss.js');
const { CRANE_VIEW, addShape, ceilingAt } = $need('src/twists/view/crane.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { boxAlong, createMemory, drawPlate, swingIn } = $need('src/twists/view/signs.js');
const { withStrike } = $need('src/twists/view/strike.js');
const PLATES = ['0 108', '97 171', '160 229', '217 279', '267 348'].map(numbers).map(([top, low]) => ({ top, low }));
const PICTURE_WIDE = 248;
const EYE_PLATE = 1;
const FOOT = 1.55;
const STILL_PLATE = 3;
const SWAY = { wide: 0.055, rate: 2.1, step: 1.4, shake: 0.09, fast: 38 };
const GAP = { open: 0.27, wind: -0.14, jump: 0.14, dip: -0.085 };
const HELD = { jump: 0.2, landed: 0.13, lighter: 0.14 };
const SPRING = { rate: 24, damping: 0.42 };
const LANDED = 0.75;
const STRETCH = { high: 1.1, wide: 0.9 };
const LIGHT = { rows: numbers('103 165 223 273'), wide: 1.5, extra: 0.1, least: 0.1, from: 1.16, to: 1.55, slope: 0.16, ray: 0.11 };
const MIDDLE_ROW = 174;
const STACK = { most: 6, wide: 1.3, deep: 0.22, pitch: 0.34, head: 1.66, spiderHead: 1.3, roof: 0.14, rim: 0.14, alpha: 0.6 };
const UNEVEN = numbers('0.05 -0.08 0.07 -0.05 0.08 -0.04');
const HOP = { press: 0.2, high: 0.25, seconds: 0.4 };
const DROP_SECONDS = 0.25;
const FLY = { seconds: 0.4, side: 1.9, rise: 1.1, fall: 0.9, turn: 4 };
const CLACK = { seconds: 0.07, volume: 0.3, highpass: 900, lowpass: 4200 };
const KNOCK = { from: 340, to: { to: 170, seconds: 0.09, type: 'square', volume: 0.14 } };
const rowsToUnits = (row, unit) => (row - MIDDLE_ROW) * unit;
const isLanding = (rig) => rig.time > LANDED && rig.time < LANDED + HELD.landed;
const loadMemory = createMemory((rig) => ({ load: loadOf(rig.room), at: -Infinity }));
function isLighter(rig) {
const mem = loadMemory(rig);
const load = loadOf(rig.room);
if (load < mem.load) mem.at = rig.time;
mem.load = load;
return rig.time - mem.at < HELD.lighter;
}
function gapGoal(rig) {
const open = loadOf(rig.room) === 0 ? GAP.open : 0;
if (rig.calm) return open;
const { wind, past } = windOf(rig.room);
const lighter = isLighter(rig);
if (wind > 0) return open + GAP.wind * wind;
if (past < HELD.jump) return open + GAP.jump;
return isLanding(rig) || lighter ? open + GAP.dip : open;
}
const gapOf = bodySpring(gapGoal, SPRING);
function poseOf(rig) {
const gap = gapOf(rig);
const open = loadOf(rig.room) === 0;
const pulse = open ? 0 : gap;
const { wind } = windOf(rig.room);
const rock = (i) => SWAY.wide * Math.sin(rig.time * SWAY.rate + i * SWAY.step);
const shake = (i) => SWAY.shake * wind * Math.sin(rig.time * SWAY.fast + i * Math.PI);
const sway = (i) => (rig.calm ? 0 : rock(i) + shake(i));
return {
gap,
open,
wide: 1 - pulse * STRETCH.wide,
high: 1 + pulse * STRETCH.high,
shifts: PLATES.map((plate, i) => [sway(i), (i - STILL_PLATE) * gap]),
};
}
function inFrame(ctx, { wide, high }, draw) {
ctx.save();
ctx.translate(0, FOOT);
ctx.scale(wide, high);
ctx.translate(0, -FOOT);
draw();
ctx.restore();
}
function drawRays(ctx, seams) {
ctx.beginPath();
seams.forEach((middle, i) => {
const down = (i - (seams.length - 1) / 2) * LIGHT.slope;
for (const way of [-1, 1]) addLine(ctx, [way * LIGHT.from, middle + down], [way * LIGHT.to, middle + 2 * down]);
});
line(ctx, { colour: COLOURS.ink, width: LIGHT.ray });
}
function drawLight(ctx, { open, gap, shifts }, unit) {
if (!open || gap < LIGHT.least) return;
const tall = gap + LIGHT.extra;
const seams = LIGHT.rows.map((row, i) => rowsToUnits(row, unit) + (shifts[i][1] + shifts[i + 1][1]) / 2);
ctx.beginPath();
for (const middle of seams) ctx.rect(-LIGHT.wide / 2, middle - tall / 2, LIGHT.wide, tall);
paint(ctx, COLOURS.ink);
drawRays(ctx, seams);
}
function drawBody(ctx, picture) {
const pose = poseOf(picture.rig);
inFrame(ctx, pose, () => {
drawLight(ctx, pose, picture.unit);
for (let i = PLATES.length - 1; i >= 0; i -= 1) {
const { top, low } = PLATES[i];
ctx.save();
ctx.translate(...pose.shifts[i]);
drawPart(ctx, picture, [0, top, PICTURE_WIDE, low - top]);
ctx.restore();
}
});
}
function movedEyes(rig, eyes) {
const { wide, high, shifts } = poseOf(rig);
const [side, down] = shifts[EYE_PLATE];
return eyes.map((eye) => eye.map(([left, top]) => [(left + side) * wide, FOOT + (top + down - FOOT) * high]));
}
const TOWER_LOOK = bossLook('tower', { draw: drawBody, eyes: movedEyes });
const memoryOf = createMemory((room) => ({ load: loadOf(room), heard: loadOf(room), since: DROP_SECONDS, gone: [], top: null }));
function heaveOf({ calm }, room) {
if (calm) return 0;
const { wind, past } = windOf(room);
if (wind > 0) return HOP.press * wind;
return past < HOP.seconds ? -HOP.high * Math.sin((past / HOP.seconds) * Math.PI) : 0;
}
const headOf = ({ spec }) => (spec.twist.startsWith('guard') ? STACK.spiderHead : STACK.head);
function footOf(room, [left, top], count) {
const roof = ceilingAt(room.shape, left);
const least = Number.isFinite(roof) ? roof + STACK.roof + count * STACK.pitch : -Infinity;
return Math.max(least, top - headOf(room));
}
function slabsOf(pen, room, at) {
const mem = memoryOf(room);
const count = Math.min(STACK.most, loadOf(room));
const sunk = pen.calm ? 1 : swingIn(mem.since / DROP_SECONDS);
const foot = footOf(room, at, count) + heaveOf(pen, room) - STACK.pitch * (1 - sunk);
return Array.from({ length: count }, (_, i) => [at[0] + UNEVEN[i], foot - STACK.deep / 2 - i * STACK.pitch]);
}
function drawSlabs({ ctx, colour }, slabs, alpha = STACK.alpha) {
if (!slabs.length) return;
ctx.beginPath();
for (const { at, turn = 0 } of slabs) {
addShape(ctx, boxAlong(at, [Math.cos(turn), Math.sin(turn)], { long: STACK.wide, deep: STACK.deep }));
}
line(ctx, { colour: COLOURS.bg, width: STACK.rim, alpha });
paint(ctx, colour, alpha);
}
function drawStack(pen, { room }) {
const at = bossShown(pen, room);
if (!at) return;
const places = slabsOf(pen, room, at);
memoryOf(room).top = places.at(-1) ?? null;
drawSlabs(pen, places.map((place) => ({ at: place })));
}
function drawFlying(pen, { room }) {
if (pen.calm) return;
for (const { age, from, way } of memoryOf(room).gone) {
const done = age / FLY.seconds;
const at = [from[0] + way * FLY.side * done, from[1] - FLY.rise * Math.sin(done * Math.PI) + FLY.fall * done * done];
drawSlabs(pen, [{ at, turn: way * FLY.turn * done }], STACK.alpha * (1 - done * done));
}
}
function step(room, seconds) {
const mem = memoryOf(room);
const load = loadOf(room);
const isLighter = load < mem.load;
mem.load = load;
mem.since += seconds;
for (const flying of mem.gone) flying.age += seconds;
mem.gone = mem.gone.filter(({ age }) => age < FLY.seconds);
if (!isLighter || !mem.top) return;
mem.since = 0;
mem.gone.push({ age: 0, from: mem.top, way: mem.top[0] > 0 ? -1 : 1 });
}
function hear({ sound, layer: { room } }, event) {
if (event.type !== 'break' && event.type !== 'burst') return;
const mem = memoryOf(room);
const load = loadOf(room);
if (load < mem.heard) {
sound.noise(CLACK);
sound.tone(KNOCK.from, KNOCK.to);
}
mem.heard = load;
}
const LOAD_VIEW = {
floor: (pen, scene) => {
drawStack(pen, scene);
drawFlying(pen, scene);
},
step,
hear,
};
const CRATE = { most: 2.2, share: 0.78, start: 0.55, stands: 0.22, goes: 0.72, edge: 0.16, plank: 0.14, inner: 0.3, clear: 0.1 };
const TRAIL = { apart: 0.34, width: 0.2 };
const DUST = { from: 0.2, to: 0.8, small: 0.22, grow: 0.3, out: 0.2, rise: 0.9, alpha: 0.85 };
function drawTrail(ctx, { along, side, alpha }) {
ctx.beginPath();
for (const aside of [-TRAIL.apart, 0, TRAIL.apart]) addLine(ctx, [0, aside * side], [along - side / 2, aside * side]);
line(ctx, { colour: COLOURS.red, width: TRAIL.width, alpha });
}
function drawHeavy(ctx, { along, side, alpha }) {
const half = side / 2;
drawPlate(ctx, [[along - half, -half], [along + half, -half], [along + half, half], [along - half, half]],
{ face: COLOURS.wall, edge: COLOURS.red, width: CRATE.edge, alpha });
const inner = half - CRATE.inner;
ctx.beginPath();
addLine(ctx, [along - inner, -half], [along - inner, half]);
addLine(ctx, [along + inner, -half], [along + inner, half]);
addLine(ctx, [along - inner, inner], [along + inner, -inner]);
line(ctx, { colour: COLOURS.red, width: CRATE.plank, alpha });
}
function drawDust(ctx, { deep, side, done }) {
const part = (done - DUST.from) / (DUST.to - DUST.from);
if (part < 0 || part >= 1) return;
const radius = DUST.small + DUST.grow * part;
ctx.beginPath();
for (const way of [-1, 1]) {
for (const [up, out] of [[0, DUST.out * part], [DUST.rise * part, 0]]) {
const [along, across] = [deep - radius - up, way * (side / 2 + out)];
ctx.moveTo(along + radius, across);
ctx.arc(along, across, radius, 0, TURN);
}
}
paint(ctx, COLOURS.pale, DUST.alpha * (1 - part));
}
function towerThing({ ctx }, { deep, half, done }) {
const side = Math.min(CRATE.most, 2 * half * CRATE.share);
const fall = hold(done / CRATE.stands, 0, 1);
const along = mix(deep * CRATE.start, deep - side / 2 - CRATE.clear, fall * fall);
const alpha = 1 - hold((done - CRATE.goes) / (1 - CRATE.goes), 0, 1);
if (fall < 1) drawTrail(ctx, { along, side, alpha: 1 - fall });
drawHeavy(ctx, { along, side, alpha });
drawDust(ctx, { deep, side, done });
}
const towerView = ({ title }) => (
withBoss(withStrike(inTurn(CRANE_VIEW, LOAD_VIEW), { drawThing: towerThing }), { title })
);
Object.assign($out, { TOWER_LOOK, towerView });
},
'src/twists/view/crane.js': ($out, $need, $part, $here) => {
Object.assign($out, { addShape, ceilingAt, drawCrate });
const { holds } = $need('src/core/geometry.js');
const { roomById } = $need('src/core/levels.js');
const { drawFoeSign } = $need('src/view/cast/foe/index.js');
const { createSpring, follow, hold, mix } = $need('src/view/cast/springs.js');
const { COLOURS, FONT, foeColour } = $need('src/view/palette.js');
const { TURN, addLine, line, paint, traceLine } = $need('src/view/room/trace.js');
const { craneOf, dropOf } = $need('src/twists/crane.js');
const { boxAlong, createMemory, drawPlate, rimmed, swingIn } = $need('src/twists/view/signs.js');
const BEAM = { rise: 2.1, inset: 0.3, width: 0.07, alpha: 0.45 };
const TROLLEY = { long: 0.62, deep: 0.2, rest: 0.9, width: 0.06, alpha: 0.7 };
const CRATE = { wide: 1.96, high: 1.36, hang: 1.02, edge: 0.1, face: -0.44, faceSize: 1.02, number: 0.5, font: 1.08, rim: 0.14 };
const ROPE = { width: 0.05, alpha: 0.5, half: 0.4 };
const BEAT = { every: 1.4, flash: 0.2, move: 0.12, seconds: 0.4 };
const TRAVEL = { rate: 30, damping: 0.85 };
const HOOK_SECONDS = 0.3;
const HOOK_FROM = 0.5;
const FALL_SECONDS = 0.55;
const SHRINK = 0.55;
const CORNERS = { half: 0.62, arm: 0.3, width: 0.09, quiet: 0.55 };
const RAYS = { count: 8, from: 0.5, to: 0.86, width: 0.09 };
const END = { seconds: 0.4, dust: 6, from: 0.45, to: 1.1, width: 0.08, far: 1.3, spin: 4 };
const PLANK = { long: 0.6, deep: 0.18 };
const WAYS = [{ across: -0.9, down: -0.45 }, { across: 0.85, down: -0.55 }, { across: -0.6, down: 0.8 }, { across: 0.75, down: 0.65 }];
const WORDS = { most: 2, text: 'BROKEN', reach: { up: 0.9, down: 0.9, side: 0.9 }, size: 1.1 };
const HARBOUR_SECTOR = 2;
const RATTLE = { seconds: 0.05, volume: 0.13, highpass: 1600, lowpass: 6000 };
const RATTLES = [{ delay: 0 }, { delay: 0.07 }, { delay: 0.14 }];
const THUD = { to: 40, seconds: 0.24, type: 'triangle', volume: 0.34 };
const THUD_FROM = 120;
const CRACK = { seconds: 0.22, volume: 0.35, highpass: 500, lowpass: 7000, to: 600 };
const NOTE = { seconds: 0.2, type: 'square', volume: 0.12 };
const NOTES = [{ step: 2, delay: 0.06 }, { step: 4, delay: 0.17 }];
const NOTE_BASE = 392;
const HEARD = { kick: 4, freeze: 0.08, ring: { radius: 1.1, seconds: 0.3, width: 0.1 }, sparks: { count: 14, speed: 9 } };
function addShape(ctx, [first, ...rest]) {
ctx.moveTo(...first);
for (const corner of rest) ctx.lineTo(...corner);
ctx.closePath();
}
const memoryOf = createMemory(() => ({
trolley: createSpring(), placed: false, goal: 0, used: false, said: 0, hook: HOOK_SECONDS, fall: FALL_SECONDS, ends: [],
}));
function ceilingAt(shape, left) {
let top = Infinity;
shape.forEach(([fromLeft, fromTop], i) => {
const [toLeft, toTop] = shape[(i + 1) % shape.length];
if ((left - fromLeft) * (left - toLeft) > 0 || fromLeft === toLeft) return;
top = Math.min(top, fromTop + ((toTop - fromTop) * (left - fromLeft)) / (toLeft - fromLeft));
});
return top;
}
function yardOf({ shape }) {
const lefts = shape.map(([left]) => left);
const [from, to] = [Math.min(...lefts) + BEAM.inset, Math.max(...lefts) - BEAM.inset];
const [near, far] = [from + TROLLEY.rest, to - TROLLEY.rest];
return {
y: Math.min(...shape.map(([, down]) => down)) - BEAM.rise, from, to,
rest: ceilingAt(shape, far) >= ceilingAt(shape, near) ? far : near,
};
}
function drawBeam({ ctx, colour }, { from, to, y }) {
traceLine(ctx, [from, y], [to, y]);
line(ctx, { colour, width: BEAM.width, alpha: BEAM.alpha });
}
function drawTrolley({ ctx, colour }, at) {
drawPlate(ctx, boxAlong(at, [1, 0], { long: TROLLEY.long, deep: TROLLEY.deep }),
{ face: COLOURS.wall, edge: colour, width: TROLLEY.width, alpha: TROLLEY.alpha });
}
function drawRopes({ ctx, colour }, from, { at: [left, top], size }) {
const [aside, high] = [CRATE.wide * size * ROPE.half, (CRATE.high * size) / 2];
ctx.beginPath();
addLine(ctx, from, [left - aside, top - high]);
addLine(ctx, from, [left + aside, top - high]);
line(ctx, { colour, width: ROPE.width, alpha: ROPE.alpha });
}
function drawNumber({ ctx }, [left, top], { order, size }) {
ctx.save();
ctx.font = `${size}px ${FONT}`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.strokeStyle = COLOURS.bg;
ctx.lineWidth = CRATE.rim;
ctx.strokeText(String(order), left, top);
ctx.fillStyle = COLOURS.ink;
ctx.fillText(String(order), left, top);
ctx.restore();
}
function drawCrate(pen, { at: [left, top], size, foe, sector, white }) {
const corners = boxAlong([left, top], [1, 0], { long: CRATE.wide * size, deep: CRATE.high * size });
const paper = foeColour(foe.key);
drawPlate(pen.ctx, corners, { face: paper, edge: white ? COLOURS.ink : paper, width: CRATE.edge });
drawFoeSign(pen.ctx, { at: [left + CRATE.face * size, top], size: CRATE.faceSize * size, paper, sector });
if (foe.order !== undefined) drawNumber(pen, [left + CRATE.number * size, top], { order: foe.order, size: CRATE.font * size });
}
function beatOf({ time, calm }, { used }) {
if (used) return { dip: 0, white: false };
if (calm) return { dip: 0, white: true };
const phase = time % BEAT.every;
const dip = phase < BEAT.seconds ? Math.sin((phase / BEAT.seconds) * Math.PI) * BEAT.move : 0;
return { dip, white: phase < BEAT.flash };
}
function goalOf({ preview, room }, yard) {
const { falling, due } = craneOf(room);
const at = falling?.at ?? due ?? (preview && dropOf(preview)?.at);
return at ? hold(at[0], yard.from + TROLLEY.long / 2, yard.to - TROLLEY.long / 2) : yard.rest;
}
function placeTrolley(pen, scene, yard) {
const mem = memoryOf(scene.room);
mem.goal = goalOf(scene, yard);
if (pen.calm || !mem.placed) Object.assign(mem.trolley, { value: mem.goal, speed: 0 });
mem.placed = true;
return mem.trolley.value;
}
const sectorOf = ({ layer }) => roomById(layer.spec.id)?.sector ?? HARBOUR_SECTOR;
function drawHooked(pen, scene, { yard, left }) {
const mem = memoryOf(scene.room);
const { waiting: [foe], falling } = craneOf(scene.room);
if (!foe || falling) return;
const { dip, white } = beatOf(pen, mem);
const come = pen.calm ? 1 : swingIn(mem.hook / HOOK_SECONDS);
const at = [left, yard.y + CRATE.hang - HOOK_FROM * (1 - come) + dip];
drawRopes(pen, [left, yard.y], { at, size: 1 });
drawCrate(pen, { at, size: 1, foe, sector: sectorOf(scene), white: white || Boolean(scene.preview?.mark) });
}
function traceCorners(ctx, [left, top]) {
ctx.beginPath();
for (const [across, down] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
const [cornerLeft, cornerTop] = [left + across * CORNERS.half, top + down * CORNERS.half];
ctx.moveTo(cornerLeft - across * CORNERS.arm, cornerTop);
ctx.lineTo(cornerLeft, cornerTop);
ctx.lineTo(cornerLeft, cornerTop - down * CORNERS.arm);
}
}
function traceRays(ctx, [left, top]) {
ctx.beginPath();
for (let i = 0; i < RAYS.count; i += 1) {
const angle = ((i + 1 / 2) / RAYS.count) * TURN;
const [across, down] = [Math.cos(angle), Math.sin(angle)];
addLine(ctx, [left + across * RAYS.from, top + down * RAYS.from], [left + across * RAYS.to, top + down * RAYS.to]);
}
}
function drawDue(pen, room) {
const { falling, due } = craneOf(room);
const at = falling?.at ?? due;
if (!at || !room.pockets.some(({ shape }) => holds(shape, at))) return;
traceCorners(pen.ctx, at);
line(pen.ctx, { colour: pen.colour, width: CORNERS.width, alpha: CORNERS.quiet });
}
function floor(pen, scene) {
const yard = yardOf(scene.room);
const left = placeTrolley(pen, scene, yard);
drawDue(pen, scene.room);
drawBeam(pen, yard);
drawTrolley(pen, [left, yard.y]);
drawHooked(pen, scene, { yard, left });
}
function aim(pen, { preview }) {
const drop = dropOf(preview);
if (!drop) return;
if (drop.breaks) traceRays(pen.ctx, drop.at);
else traceCorners(pen.ctx, drop.at);
rimmed(pen.ctx, { colour: COLOURS.ink, width: drop.breaks ? RAYS.width : CORNERS.width });
}
function drawDust({ ctx }, { at: [left, top], age }) {
const done = age / END.seconds;
ctx.beginPath();
for (let i = 0; i < END.dust; i += 1) {
const angle = (i / END.dust) * TURN;
const [from, to] = [mix(END.from, END.to, done), mix(END.from, END.to, hold(2 * done, 0, 1))];
addLine(ctx, [left + Math.cos(angle) * from, top + Math.sin(angle) * from], [left + Math.cos(angle) * to, top + Math.sin(angle) * to]);
}
line(ctx, { colour: COLOURS.pale, width: END.width, alpha: 1 - done });
}
function drawPlanks({ ctx, colour }, { at: [left, top], age }) {
const done = age / END.seconds;
const out = (1 - (1 - done) ** 2) * END.far;
ctx.beginPath();
WAYS.forEach(({ across, down }, i) => {
const turn = i + END.spin * done;
addShape(ctx, boxAlong([left + across * out, top + down * out], [Math.cos(turn), Math.sin(turn)], PLANK));
});
paint(ctx, colour, 1 - done);
}
function drawEnds(pen, room) {
for (const end of memoryOf(room).ends) {
if (end.broke) drawPlanks(pen, end);
else drawDust(pen, end);
}
}
function drawFall(pen, scene) {
const { falling } = craneOf(scene.room);
const foe = falling && scene.room.stock.find(({ id }) => id === falling.id);
if (!foe) return;
const mem = memoryOf(scene.room);
const done = pen.calm ? 1 : hold(1 - falling.left / mem.fall, 0, 1);
const yard = yardOf(scene.room);
const from = [mem.trolley.value, yard.y + CRATE.hang];
const at = [mix(from[0], falling.at[0], done), mix(from[1], falling.at[1], done * done)];
const size = mix(1, SHRINK, done);
drawRopes(pen, [from[0], yard.y], { at, size });
drawCrate(pen, { at, size, foe, sector: sectorOf(scene), white: false });
}
function over(pen, scene) {
drawFall(pen, scene);
drawEnds(pen, scene.room);
}
function step(room, seconds) {
const mem = memoryOf(room);
if (mem.placed) follow(mem.trolley, mem.goal, { ...TRAVEL, seconds });
mem.hook = Math.min(HOOK_SECONDS, mem.hook + seconds);
for (const end of mem.ends) end.age += seconds;
mem.ends = mem.ends.filter(({ age }) => age < END.seconds);
}
function hearLower({ sound }, mem, { seconds }) {
mem.fall = seconds;
for (const delay of RATTLES) sound.noise({ ...RATTLE, ...delay });
}
function endFall({ effects, sound, calm, colour }, mem, { at, broke }) {
if (!calm) mem.ends.push({ at, broke, age: 0 });
mem.hook = 0;
sound.tone(THUD_FROM, THUD);
effects.kick([0, 1], HEARD.kick);
effects.ring(at, { ...HEARD.ring, colour });
}
function hearBreak(scene, mem, event) {
const { effects, sound, colour, say } = scene;
const at = [event.x, event.y];
endFall(scene, mem, { at, broke: true });
effects.freeze(HEARD.freeze);
effects.burst(at, HEARD.sparks.count, { colour, speed: HEARD.sparks.speed });
sound.noise(CRACK);
for (const { step: note, delay } of NOTES) sound.tone(sound.note(note, NOTE_BASE), { ...NOTE, delay });
if (mem.said >= WORDS.most) return;
mem.said += 1;
say(at, WORDS);
}
const HEARS = {
cut: (scene, mem, { mark }) => {
if (mark) mem.used = true;
},
lower: hearLower,
release: (scene, mem, { x, y }) => endFall(scene, mem, { at: [x, y], broke: false }),
break: hearBreak,
};
function hear(scene, event) {
HEARS[event.type]?.(scene, memoryOf(scene.layer.room), event);
}
const CRANE_VIEW = { floor, aim, over, step, hear };
Object.assign($out, { sectorOf, CRANE_VIEW });
},
'src/twists/crane.js': ($out, $need, $part, $here) => {
Object.assign($out, { craneOf, dropOf });
const { centerOf, distance, holds } = $need('src/core/geometry.js');
const { radiusOf } = $need('src/core/room/rules.js');
const { PLAIN, release } = $need('src/core/room/twists.js');
const { numberLists } = $need('src/twists/numbers.js');
const { turnRuns } = $need('src/twists/turn.js');
const FALL = 0.55;
const JUMPS_OUT = 1.3;
const ROOF = 2.3;
const PLACES = Object.freeze(numberLists('1.5 0, 1.5 1.2, 1.5 -1.2, 2.5 0, 3.5 0, 2.5 1.3, 2.5 -1.3, 4.5 0, 3.5 1.3, 3.5 -1.3'));
const BESIDE = 3;
const CLEAR = 0.7;
const waitingOf = (room) => room.stock.slice(room.own.falling ? 1 : 0);
function placeAt(room, point, [away, aside]) {
const middle = centerOf(room.shape);
const far = distance(point, middle);
const [across, down] = [(middle[0] - point[0]) / far, (middle[1] - point[1]) / far];
return [point[0] + across * away - down * aside, point[1] + down * away + across * aside];
}
const isOpenGround = ({ pockets }, at) => pockets.some(({ shape }) => holds(shape, at));
const isFree = (room, at) => isOpenGround(room, at) && room.foes.every((foe) => distance([foe.x, foe.y], at) > radiusOf(foe) + CLEAR);
function placeOf(room, point) {
const places = PLACES.map((place) => placeAt(room, point, place));
const beside = places.slice(0, BESIDE).find((at) => isOpenGround(room, at));
if (!beside) return places[0];
return places.find((at) => isFree(room, at)) ?? beside;
}
function craneOf(room) {
const { falling, drops: [landing] } = room.own;
return { waiting: waitingOf(room), falling, due: landing && !falling ? placeOf(room, landing) : null };
}
function dropOf({ mark, after, left, bursts }) {
if (!mark) return null;
const room = { ...after, pockets: left, foes: after.foes.filter((foe) => !bursts.includes(foe)) };
const at = placeOf(room, mark.point);
return { at, breaks: !isOpenGround(room, at) };
}
function landing(room, [{ to: point }]) {
const { own } = room;
const found = waitingOf(room)[own.drops.length];
const plain = PLAIN.landing();
if (!found) return plain;
return { ...plain, patch: { ...plain.patch, own: { ...own, drops: [...own.drops, point] } }, mark: { drop: found.id, point } };
}
function lower(room, at) {
const [{ id }] = room.stock;
room.own = { ...room.own, drops: room.own.drops.slice(1), falling: { id, at, left: FALL } };
room.events.push({ type: 'lower', id, x: at[0], y: at[1], seconds: FALL });
}
function land(room, [left, top]) {
const [foe] = room.stock;
if (room.pockets.some(({ shape }) => holds(shape, [left, top]))) {
release(room, Object.assign(foe, { speed: foe.speed * JUMPS_OUT }), [left, top]);
return;
}
room.stock.splice(0, 1);
room.events.push({ type: 'break', id: foe.id, x: left, y: top });
}
function fall(room, seconds) {
const { falling } = room.own;
const left = Math.max(0, falling.left - seconds);
const waits = left > 0 || turnRuns(room);
room.own = { ...room.own, falling: waits ? { ...falling, left } : null };
if (!waits) land(room, falling.at);
}
function step(room, seconds) {
if (room.own.falling) {
fall(room, seconds);
return;
}
if (turnRuns(room) || !room.stock.length) return;
const [point] = room.own.drops;
if (point) lower(room, placeOf(room, point));
else if (!room.foes.length) lower(room, centerOf(room.pockets[0].shape));
}
function advice(room) {
if (!room.stock.length) return 'NOW BURST THEM, LOWEST FIRST';
return room.claimed.length ? 'LAND ON WON GROUND: CRATE BREAKS' : null;
}
const CRANE = {
...PLAIN,
name: 'crane',
words: { title: 'THE CRANE', line: 'IT DROPS A GHOST WHERE YOU LAND' },
advice,
ground: { ...PLAIN.ground, roof: ROOF, rows: 2 },
create: () => ({ drops: [], falling: null }),
step,
landing,
};
Object.assign($out, { CRANE });
},
'src/twists/boss/tower.js': ($out, $need, $part, $here) => {
const { CRANE } = $need('src/twists/crane.js');
const { bossOf, laneOf } = $need('src/twists/boss/boss.js');
const DOWN = [0, 1];
const loadOf = ({ foes, stock }) => stock.length + foes.filter((foe) => foe.order !== undefined).length;
const numbersOf = ({ foes }) => foes.filter((foe) => foe.order !== undefined).map((foe) => foe.order);
function advice(room) {
const numbers = numbersOf(room);
if (room.stock.length) return CRANE.advice(room);
if (!numbers.length) return null;
return `SQUEEZE NUMBER ${Math.min(...numbers)}${numbers.length > 1 ? ' FIRST' : ' TO OPEN IT'}`;
}
const TOWER = bossOf(CRANE, {
name: 'tower',
words: { title: 'THE TOWER', line: 'BURST EVERY NUMBER AND IT OPENS' },
advice,
opens: (room) => loadOf(room) === 0,
partsOf: (room) => laneOf(room, DOWN),
});
Object.assign($out, { loadOf, TOWER });
},
'src/twists/view/bosses/moth.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawWing });
const { distance } = $need('src/core/geometry.js');
const { hold, mix, mixPoint, smooth } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { TURN, addLine, line, paint, traceShape } = $need('src/view/room/trace.js');
const { bossIn } = $need('src/twists/boss/boss.js');
const { isLit, lampOf } = $need('src/twists/halve.js');
const { numberLists } = $need('src/twists/numbers.js');
const { windOf } = $need('src/twists/strike.js');
const { bossLook, bossShown, drawPart, withBoss } = $need('src/twists/view/boss.js');
const { HALVE_VIEW, WARM } = $need('src/twists/view/halve.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { createMemory, drawArrow, drawPlate } = $need('src/twists/view/signs.js');
const { withStrike } = $need('src/twists/view/strike.js');
const WIDE_PIXELS = 348;
const mirrored = (points) => points.map(([left, top]) => [WIDE_PIXELS - left, top]);
const UPPER_WING = numberLists('0 0, 108 0, 114 46, 134 80, 154 100, 168 100, 168 192, 0 192');
const HEAD = numberLists('108 0, 240 0, 234 46, 198 100, 204 125, 196 190, 152 190, 144 125, 150 100, 114 46');
const [LOWER_WING, TAIL] = numberLists('0 186 160 149, 150 186 48 149');
const [LEFT, TOP, WIDE, HIGH] = LOWER_WING;
const RIGHT_LOWER_WING = [WIDE_PIXELS - LEFT - WIDE, TOP, WIDE, HIGH];
const ROOT = { upper: -0.17, lower: 0.31 };
const LAG = 0.9;
const BEAT = { rest: 4.2, lit: 17, deep: 0.3 };
const FOLD = { wide: 0.4, turn: 0.38 };
const SWEEP = { seconds: 0.45, wide: 0.24, turn: -0.14 };
const beatMemory = createMemory((rig) => ({ time: rig.time, phase: 0 }));
function phaseOf(rig) {
const memory = beatMemory(rig);
memory.phase += (rig.time - memory.time) * (isLit(rig.room) ? BEAT.lit : BEAT.rest);
memory.time = rig.time;
return memory.phase;
}
function wingsOf(rig, lag) {
const { wind, past } = windOf(rig.room);
if (rig.calm) return { wide: wind > 0 ? FOLD.wide : 1, turn: wind > 0 ? FOLD.turn : 0 };
const beat = 1 - (BEAT.deep * (1 - Math.cos(phaseOf(rig) - lag))) / 2;
const sweep = hold(1 - past / SWEEP.seconds, 0, 1) ** 2;
const folded = smooth(wind);
return { wide: mix(beat + SWEEP.wide * sweep, FOLD.wide, folded), turn: mix(SWEEP.turn * sweep, FOLD.turn, folded) };
}
function inWing(ctx, { wide, turn, side, root }, draw) {
ctx.save();
ctx.translate(0, root);
ctx.rotate(-side * turn);
ctx.scale(wide, 1);
ctx.translate(0, -root);
draw();
ctx.restore();
}
function wingPoint([left, top], { wide, turn, side, root }) {
const [across, down] = [left * wide, top - root];
const [cos, sin] = [Math.cos(-side * turn), Math.sin(-side * turn)];
return [across * cos - down * sin, root + across * sin + down * cos];
}
function drawCut(ctx, picture, outline) {
const { unit, wide, high } = picture;
ctx.save();
traceShape(ctx, outline.map(([left, top]) => [left * unit - wide / 2, top * unit - high / 2]));
ctx.clip();
drawPart(ctx, picture, [0, 0, WIDE_PIXELS, Math.max(...outline.map(([, top]) => top))]);
ctx.restore();
}
const SIDES = [
{ side: -1, upper: UPPER_WING, lower: LOWER_WING },
{ side: 1, upper: mirrored(UPPER_WING), lower: RIGHT_LOWER_WING },
];
function drawMoth(ctx, picture) {
const { rig } = picture;
const [lower, upper] = [wingsOf(rig, LAG), wingsOf(rig, 0)];
for (const { side, lower: box } of SIDES) {
inWing(ctx, { ...lower, side, root: ROOT.lower }, () => drawPart(ctx, picture, box));
}
for (const { side, upper: outline } of SIDES) {
inWing(ctx, { ...upper, side, root: ROOT.upper }, () => drawCut(ctx, picture, outline));
}
drawPart(ctx, picture, TAIL);
drawCut(ctx, picture, HEAD);
}
function eyesOnWings(rig, eyes) {
const pose = wingsOf(rig, 0);
return eyes.map((eye, i) => eye.map((point) => wingPoint(point, { ...pose, side: SIDES[i].side, root: ROOT.upper })));
}
const MOTH_LOOK = bossLook('moth', { draw: drawMoth, eyes: eyesOnWings });
const RIGHT_HALF = numberLists('0 -0.95, 0.4 -0.85, 1.95 -1.6, 1.85 -0.45, 0.75 0.1, 1.45 0.55, 1.05 1.65, 0.25 0.95, 0 1.5');
const SHAPE = [...RIGHT_HALF, ...RIGHT_HALF.slice(1, -1).reverse().map(([left, top]) => [-left, top])];
const FEELERS = [-1, 1].map((side) => numberLists('0.15 -0.95, 0.75 -1.95').map(([left, top]) => [side * left, top]));
const EDGE = { width: 0.07, alpha: 0.8, called: 0.12, rate: 4.2, deep: 0.14, gain: 2 };
const WAY = { from: 1.7, to: 1.05, least: 0.6, width: 0.08, size: 1.1 };
const DUST = { every: 0.08, most: 5, small: 0.08, large: 0.22, stray: 0.35, turn: 2.4, alpha: 0.8 };
const NEAR = 1.3;
const CAUGHT = {
ring: { inner: 2.8, radius: 1.5, seconds: 0.3, colour: WARM, width: 0.1 },
note: { from: 660, look: { to: 880, seconds: 0.09, type: 'triangle', volume: 0.12 } },
};
const FLUTTER = { beats: 5, gap: 0.05, from: 150, look: { to: 110, seconds: 0.04, type: 'triangle', volume: 0.1 } };
const CLOSE = { from: 92, look: { to: 46, seconds: 0.3, type: 'triangle', volume: 0.3 } };
const signMemory = createMemory(() => ({ grains: [], age: 0, count: 0, lit: false, caught: false, scene: null }));
function traceEdge(ctx) {
traceShape(ctx, SHAPE);
for (const [root, tip] of FEELERS) addLine(ctx, root, tip);
}
function drawEdge(pen, [left, top], look) {
const { ctx } = pen;
const beat = pen.calm ? 0 : (EDGE.deep * (1 - Math.cos(pen.time * EDGE.rate))) / 2;
ctx.save();
ctx.translate(left, top);
ctx.scale(1 - beat, 1);
traceEdge(ctx);
ctx.restore();
line(ctx, look);
}
function wayBetween(at, lamp) {
const far = distance(at, lamp);
if (far < WAY.from + WAY.to + WAY.least) return null;
return { from: mixPoint(at, lamp, WAY.from / far), to: mixPoint(at, lamp, 1 - WAY.to / far) };
}
function drawDust(ctx, grains) {
ctx.beginPath();
grains.forEach(({ at: [left, top], turn }, i) => {
const radius = mix(DUST.small, DUST.large, (i + 1) / grains.length);
const [across, down] = [left + Math.cos(turn) * DUST.stray, top + Math.sin(turn) * DUST.stray];
ctx.moveTo(across + radius, down);
ctx.arc(across, down, radius, 0, TURN);
});
paint(ctx, COLOURS.pale, DUST.alpha);
}
function placesOf(pen, room) {
const at = room.spec.dark && !room.over ? bossShown(pen, room) : null;
const lamp = at && lampOf(room);
return lamp ? { at, lamp } : null;
}
const callsIt = (room, preview) => !isLit(room) && (preview?.mark?.light ?? 0) > 0;
function floor(pen, { room, preview }) {
const places = placesOf(pen, room);
if (!places) return;
const { grains } = signMemory(room);
if (grains.length && !pen.calm) drawDust(pen.ctx, grains);
if (isLit(room) || callsIt(room, preview)) return;
const alpha = EDGE.alpha * hold(1 - bossIn(room).seen * EDGE.gain, 0, 1);
if (alpha > 0) drawEdge(pen, places.at, { colour: COLOURS.pale, width: EDGE.width, alpha });
}
function aim(pen, { room, preview }) {
const places = placesOf(pen, room);
if (!places || !callsIt(room, preview)) return;
drawEdge(pen, places.at, { colour: COLOURS.ink, width: EDGE.called });
const way = wayBetween(places.at, places.lamp);
if (way) drawArrow(pen.ctx, way, { colour: COLOURS.ink, width: WAY.width, size: WAY.size, flow: pen.time });
}
function leaveGrain(memory, room, seconds) {
memory.age += seconds;
if (memory.age < DUST.every) return;
memory.age = 0;
const boss = bossIn(room);
const flies = isLit(room) && boss && !memory.caught;
if (flies) {
memory.count += 1;
memory.grains.push({ at: [boss.x, boss.y], turn: memory.count * DUST.turn });
}
if (!flies || memory.grains.length > DUST.most) memory.grains.shift();
}
function catchAtLamp(memory, room) {
const boss = bossIn(room);
const isNear = isLit(room) && boss && distance([boss.x, boss.y], lampOf(room)) < NEAR;
if (!isLit(room)) memory.caught = false;
if (!isNear || memory.caught) return;
memory.caught = true;
const { effects, sound, calm } = memory.scene ?? {};
if (effects && !calm) effects.ring(lampOf(room), CAUGHT.ring);
sound?.tone(CAUGHT.note.from, CAUGHT.note.look);
}
function step(room, seconds) {
const memory = signMemory(room);
if (memory.lit && !isLit(room) && !room.over && bossIn(room)) memory.scene?.sound.tone(CLOSE.from, CLOSE.look);
memory.lit = isLit(room);
catchAtLamp(memory, room);
leaveGrain(memory, room, seconds);
}
function hear(scene, event) {
if (event.type !== 'cut') return;
const { room } = scene.layer;
signMemory(room).scene = scene;
if (!event.mark || !bossIn(room) || signMemory(room).caught) return;
for (let beat = 0; beat < FLUTTER.beats; beat += 1) scene.sound.tone(FLUTTER.from, { ...FLUTTER.look, delay: beat * FLUTTER.gap });
}
const WING = { from: 0.72, to: 1.7, long: 0.68, across: 0.96, notch: 0.4, sweep: 1.5, edge: 0.16, rib: 0.1, ribs: 0.6 };
const LOBES = 4;
const GUST = { ahead: 0.35, long: 0.9, width: 0.14 };
function frontOf(tip, half) {
return Array.from({ length: 2 * LOBES + 1 }, (_, i) => {
const across = i / LOBES - 1;
const back = (i % 2 ? 0 : WING.notch) + WING.sweep * across * across;
return [tip - back, across * half];
});
}
function drawGust(ctx, lobes) {
ctx.beginPath();
for (const [left, top] of lobes) {
ctx.moveTo(left + GUST.ahead, top);
ctx.lineTo(left + GUST.ahead + GUST.long, top);
}
line(ctx, { colour: COLOURS.pale, width: GUST.width });
}
function drawWing({ ctx }, { deep, half, done }) {
const tip = deep * mix(WING.from, WING.to, done);
const front = frontOf(tip, half * WING.across);
const root = [tip - deep * WING.long, 0];
drawPlate(ctx, [root, ...front], { face: COLOURS.wall, edge: COLOURS.red, width: WING.edge });
const lobes = front.filter((_, i) => i % 2);
ctx.beginPath();
for (const lobe of lobes) {
ctx.moveTo(...root);
ctx.lineTo(...lobe);
}
line(ctx, { colour: COLOURS.red, width: WING.rib, alpha: WING.ribs });
drawGust(ctx, lobes);
}
const SIGNS = inTurn(HALVE_VIEW, { floor, aim, step, hear });
const mothView = ({ title }) => withBoss(withStrike(SIGNS, { drawThing: drawWing }), { title });
Object.assign($out, { MOTH_LOOK, mothView });
},
'src/twists/view/halve.js': ($out, $need, $part, $here) => {
const { radiusOf } = $need('src/core/room.js');
const { hold, mixPoint, smooth } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { addLine, line, paint, traceCircle, traceShape } = $need('src/view/room/trace.js');
const { LONGEST_LIGHT, isLit, lampOf, lightLeft } = $need('src/twists/halve.js');
const { boxAlong, createMemory, drawInside, rimmed } = $need('src/twists/view/signs.js');
const WARM = '#ffe3a3';
const COLD = COLOURS.ice;
const GLASS = '#111829';
const LAMP = { reach: 0.42, edge: 0.09, rest: 0.9 };
const BODY = [[0, -LAMP.reach], [LAMP.reach, 0], [0, LAMP.reach], [-LAMP.reach, 0]];
const CAP = { half: 0.16, top: -0.5 };
const FLAME = { reach: 0.17 };
const CORE = BODY.map(([left, top]) => [(left * FLAME.reach) / LAMP.reach, (top * FLAME.reach) / LAMP.reach]);
const RING = { radius: 0.82, width: 0.07, rest: 0.6, track: 0.3, lit: 0.1 };
const LATE = { seconds: 0.7, every: 0.2, beat: 0.1 };
const BEAT = { every: 1.4, white: 0.2, swell: 0.35, grow: 0.12 };
const CUT = { from: 1.05, to: 1.95, width: 0.08, alpha: 0.6, dash: 0.22, gap: 0.16, flow: 1.2 };
const SHOWN = { clear: 0.16, width: 0.06, alpha: 0.85, hidden: 0.1 };
const SWEEP = { seconds: 0.25, wide: 0.9, alpha: 0.2, reach: 14, long: 40 };
const GLOW = { alpha: 0.11, fade: 0.6, flare: 0.09, settle: 0.4 };
const GLIDE = 0.3;
const SHAKE = { seconds: 0.25, reach: 0.12, rate: 55 };
const TOLD_MOST = 2;
const WORDS = { text: 'TOO FAR FROM THE LAMP', reach: { up: 1.2, down: 1.2, side: 1.2 }, size: 0.8 };
const PUFF = { colour: COLOURS.pale, speed: 3, size: 0.14, life: 0.3 };
const PUFFS = 6;
const SPARKS = { colour: WARM, speed: 7, life: 0.3, size: 0.12 };
const SPARK_COUNT = 10;
const FLASH = { inner: 0.5, radius: 1.7, seconds: 0.3, colour: WARM, width: 0.1 };
const CHORD = { notes: [0, 1, 2], apart: 2, base: 196, lowest: 2, higher: 3, gap: 0.03, look: { seconds: 0.6, type: 'triangle', volume: 0.09 } };
const MATCH = { seconds: 0.25, volume: 0.22, highpass: 1800, to: 500 };
const KNOCK = { from: 130, look: { to: 70, seconds: 0.14, type: 'sine', volume: 0.3 } };
const QUARTER = Math.PI / 2;
const TURN = Math.PI * 2;
const memoryOf = createMemory((room) => {
const at = lampOf(room);
return { from: at, to: at, age: GLIDE, used: false, told: 0, sweep: null, shake: 0 };
});
const shownAt = ({ from, to, age }) => mixPoint(from, to, smooth(age / GLIDE));
function lampShown(pen, room) {
const goal = lampOf(room);
const memory = memoryOf(room);
if (!goal || pen.calm || !memory.to) return goal;
return shownAt(memory);
}
function step(room, seconds) {
if (!room.spec.dark) return;
const memory = memoryOf(room);
const goal = lampOf(room);
if (goal && (goal[0] !== memory.to?.[0] || goal[1] !== memory.to[1])) {
Object.assign(memory, { from: memory.to ? shownAt(memory) : goal, to: goal, age: 0 });
}
memory.age += seconds;
memory.shake = Math.max(0, memory.shake - seconds);
if (memory.sweep) memory.sweep.age += seconds;
}
function beatOf(pen, room) {
if (memoryOf(room).used || isLit(room)) return { white: false, scale: 1 };
if (pen.calm) return { white: true, scale: 1 };
const time = pen.time % BEAT.every;
const swell = Math.sin(Math.PI * hold(time / BEAT.swell, 0, 1));
return { white: time < BEAT.white, scale: 1 + BEAT.grow * swell };
}
function wayFrom({ x, y }, [left, top]) {
const far = Math.hypot(left - x, top - y) || 1;
return [(left - x) / far, (top - y) / far];
}
function drawCut(ctx, [across, down], { flow, colour }) {
ctx.setLineDash([CUT.dash, CUT.gap]);
ctx.lineDashOffset = -flow * CUT.flow;
ctx.beginPath();
for (const side of [-1, 1]) {
addLine(ctx, [across * CUT.from * side, down * CUT.from * side], [across * CUT.to * side, down * CUT.to * side]);
}
line(ctx, { colour, width: CUT.width, alpha: CUT.alpha });
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
}
function toneOf(state, beat) {
if (state.aimed) return { face: COLOURS.ink, edge: COLOURS.ink, alpha: 1 };
if (state.share > 0) return { face: WARM, edge: COLOURS.amber, alpha: 1 };
return { face: GLASS, edge: beat.white ? COLOURS.ink : COLOURS.amber, alpha: beat.white ? 1 : LAMP.rest };
}
function drawBody(ctx, state, tone) {
traceShape(ctx, BODY);
paint(ctx, tone.face);
rimmed(ctx, { colour: tone.edge, width: LAMP.edge, alpha: tone.alpha });
ctx.beginPath();
addLine(ctx, [-CAP.half, CAP.top], [CAP.half, CAP.top]);
line(ctx, { colour: tone.edge, width: LAMP.edge, alpha: tone.alpha });
if (state.aimed || state.share <= 0) return;
traceShape(ctx, CORE);
paint(ctx, COLOURS.amber);
}
function drawArc(ctx, share, look) {
ctx.beginPath();
ctx.arc(0, 0, RING.radius, -QUARTER, -QUARTER + TURN * share);
line(ctx, look);
}
function drawRing(ctx, state, tone) {
if (state.aimed) {
drawArc(ctx, state.level, { colour: COLOURS.ink, width: RING.lit });
return;
}
traceCircle(ctx, [0, 0], RING.radius);
if (state.share <= 0) {
line(ctx, { colour: tone.edge, width: RING.width, alpha: tone.alpha * RING.rest });
return;
}
line(ctx, { colour: COLOURS.amber, width: RING.width, alpha: RING.track });
drawArc(ctx, state.share, { colour: state.late?.white ? COLOURS.ink : WARM, width: RING.lit });
}
function drawLamp(pen, room, state) {
const at = lampShown(pen, room);
if (!at) return;
const { ctx } = pen;
const memory = memoryOf(room);
const beat = beatOf(pen, room);
const tone = toneOf(state, beat);
const shake = pen.calm ? 0 : Math.sin(memory.shake * SHAKE.rate) * SHAKE.reach * (memory.shake / SHAKE.seconds);
ctx.save();
ctx.translate(at[0] + shake, at[1]);
const asks = !memory.used && !state.aimed && state.share <= 0 && !room.foes.some((foe) => foe.boss);
if (asks) drawCut(ctx, wayFrom(room.hero, at), { flow: pen.time, colour: tone.edge });
drawRing(ctx, state, tone);
ctx.scale(beat.scale, beat.scale);
drawBody(ctx, state, tone);
ctx.restore();
}
function lateOf(pen, left) {
if (left <= 0 || left > LATE.seconds) return null;
return { white: pen.calm || pen.time % LATE.every < LATE.beat };
}
function restOf(pen, room) {
const left = lightLeft(room);
return { aimed: false, level: 0, share: hold(left / LONGEST_LIGHT, 0, 1), late: lateOf(pen, left) };
}
function fillPockets(ctx, pockets, { colour, alpha }) {
for (const { shape } of pockets) {
traceShape(ctx, shape);
paint(ctx, colour, alpha);
}
}
function drawBands(ctx, pockets, { path, age }) {
const gone = (age / SWEEP.seconds) * SWEEP.reach;
const [dx, dy] = path.dir;
const bands = [1, -1].map((side) => boxAlong(
[path.from[0] - dy * gone * side, path.from[1] + dx * gone * side], path.dir, { long: SWEEP.long, deep: SWEEP.wide },
));
for (const { shape } of pockets) {
drawInside(ctx, shape, () => {
for (const band of bands) {
traceShape(ctx, band);
paint(ctx, COLD, SWEEP.alpha);
}
});
}
}
function glowOf(left, sweep) {
const flare = sweep ? GLOW.flare * hold(1 - sweep.age / GLOW.settle, 0, 1) : 0;
return (GLOW.alpha + flare) * hold(left / GLOW.fade, 0, 1);
}
function drawLight(pen, room) {
const left = lightLeft(room);
if (room.over || left <= 0) return;
const { sweep } = memoryOf(room);
fillPockets(pen.ctx, room.pockets, { colour: COLD, alpha: pen.calm ? GLOW.alpha : glowOf(left, sweep) });
if (!pen.calm && sweep && sweep.age < SWEEP.seconds) drawBands(pen.ctx, room.pockets, sweep);
}
function floor(pen, { room, preview }) {
if (!room.spec.dark) return;
drawLight(pen, room);
if (!preview) drawLamp(pen, room, restOf(pen, room));
}
function drawShown(ctx, room) {
ctx.beginPath();
for (const foe of room.foes) {
if (foe.boss || foe.seen > SHOWN.hidden) continue;
const radius = radiusOf(foe) + SHOWN.clear;
ctx.moveTo(foe.x + radius, foe.y);
ctx.arc(foe.x, foe.y, radius, 0, TURN);
}
line(ctx, { colour: COLOURS.pale, width: SHOWN.width, alpha: SHOWN.alpha });
}
function aim(pen, { room, preview }) {
if (!room.spec.dark || !lampOf(room)) return;
const level = preview.mark?.light ?? 0;
const rest = restOf(pen, room);
if (level <= 0 || rest.share > level) {
drawLamp(pen, room, rest);
return;
}
drawLamp(pen, room, { aimed: true, level, share: 0, late: null });
if (!isLit(room)) drawShown(pen.ctx, room);
}
function hearLight({ effects, sound, calm }, room, { paths, mark }) {
const memory = memoryOf(room);
memory.used = true;
memory.sweep = { path: paths[0], age: 0 };
const at = memory.to && !calm ? shownAt(memory) : lampOf(room);
if (at) {
effects.burst(at, SPARK_COUNT, SPARKS);
if (!calm) effects.ring(at, FLASH);
}
sound.noise(MATCH);
const first = CHORD.lowest + Math.ceil(CHORD.higher * mark.even);
CHORD.notes.forEach((i) => sound.tone(sound.note(first + i * CHORD.apart, CHORD.base), { ...CHORD.look, delay: i * CHORD.gap }));
}
function hearDark({ effects, sound, say }, room) {
const at = lampOf(room);
if (!at || room.over) return;
const memory = memoryOf(room);
memory.shake = SHAKE.seconds;
effects.burst(at, PUFFS, PUFF);
sound.tone(KNOCK.from, KNOCK.look);
if (memory.told >= TOLD_MOST) return;
memory.told += 1;
say(at, WORDS);
}
function hear(scene, event) {
const { room } = scene.layer;
if (event.type !== 'cut' || !room.spec.dark) return;
if (event.mark) hearLight(scene, room, event);
else if (!isLit(room)) hearDark(scene, room);
}
function over() {}
const HALVE_VIEW = { floor, aim, over, step, hear };
Object.assign($out, { WARM, HALVE_VIEW });
},
'src/twists/halve.js': ($out, $need, $part, $here) => {
Object.assign($out, { evenOf, lampOf });
const { areaOf, edgesOf, halfOf } = $need('src/core/geometry.js');
const { SLIVER, cutAll } = $need('src/core/room/cut.js');
const { SEEN_FADE } = $need('src/core/room/foes.js');
const { livePockets, pressureIn } = $need('src/core/room/rules.js');
const { PLAIN } = $need('src/core/room/twists.js');
const { turnRuns } = $need('src/twists/turn.js');
const LONGEST_LIGHT = 2.6;
const DARK_EVEN = 0.25;
const EVEN_SPAN = 0.35;
const TINY = { ghosts: 0.5, boss: 1 };
const CORNERS = 3;
const sidesOf = (line) => ({ shape }) => [1, -1].map((sign) => areaOf(halfOf(shape, line, sign)));
const lightOf = (even) => Math.max(0, Math.min(1, (even - DARK_EVEN) / EVEN_SPAN));
function evenOf(room, path) {
const parts = livePockets(room).map(sidesOf(path));
const sides = [0, 1].map((side) => parts.reduce((sum, part) => sum + part[side], 0));
const larger = Math.max(...sides);
const even = larger ? Math.min(...sides) / larger : 0;
const isCut = parts.some((part) => Math.min(...part) > SLIVER);
return { even, light: isCut ? lightOf(even) : 0 };
}
const tinyPart = (foes) => (foes.some((foe) => foe.boss) ? TINY.boss : TINY.ghosts);
const isTiny = (room, { shape, foes }) => pressureIn({ ...room, need: room.need * tinyPart(foes) }, shape, foes.length) >= 1;
function leavesTiny(room, paths) {
const before = livePockets(room);
return cutAll(before, paths).kept.some((pocket) => !before.includes(pocket) && isTiny(room, pocket));
}
function lightOfCut(room, paths) {
const found = evenOf(room, paths[0]);
return leavesTiny(room, paths) ? { ...found, light: 1 } : found;
}
function middleOf(shape) {
const sum = { area: 0, left: 0, top: 0 };
for (const [from, to] of edgesOf(shape)) {
const area = from[0] * to[1] - to[0] * from[1];
sum.area += area;
sum.left += ((from[0] + to[0]) / CORNERS) * area;
sum.top += ((from[1] + to[1]) / CORNERS) * area;
}
return [sum.left / sum.area, sum.top / sum.area];
}
function lampOf(room) {
const sum = { area: 0, left: 0, top: 0 };
for (const { shape } of livePockets(room)) {
const area = areaOf(shape);
const [left, top] = middleOf(shape);
sum.area += area;
sum.left += left * area;
sum.top += top * area;
}
return sum.area ? [sum.left / sum.area, sum.top / sum.area] : null;
}
function landing(room, paths) {
if (!room.spec.dark) return PLAIN.landing(room, paths);
const found = lightOfCut(room, paths);
const lit = LONGEST_LIGHT * found.light * SEEN_FADE;
const own = { ...room.own, left: Math.max(room.own.left, lit) };
return { lines: [], patch: { lit, own }, mark: found.light > 0 ? found : null };
}
const lightLeft = ({ own }) => own.left / SEEN_FADE;
const isLit = ({ own }) => own.left > 0;
function step(room, seconds) {
if (!isLit(room)) return;
const left = Math.max(0, room.own.left - (turnRuns(room) ? 0 : seconds * SEEN_FADE));
room.own = { ...room.own, left };
for (const foe of room.foes) foe.seen = Math.max(foe.seen, left);
}
const opens = (room) => !room.spec.dark || isLit(room);
const HALVE = {
...PLAIN,
name: 'halve',
instead: 'dark',
words: { title: 'HALVE THE DARK', line: 'CUT THROUGH THE LAMP FOR LIGHT' },
advice: (room) => (isLit(room) ? 'THE GHOSTS ARE LIT. SQUEEZE THEM.' : null),
ground: { ...PLAIN.ground, rows: 2 },
create: () => ({ left: 0 }),
step,
landing,
opens,
};
Object.assign($out, { LONGEST_LIGHT, lightLeft, isLit, HALVE });
},
'src/twists/view/bosses/keeper.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawLongDrawer });
const { edgesOf } = $need('src/core/geometry.js');
const { hold, mix, smooth } = $need('src/view/cast/springs.js');
const { COLOURS, foeColour } = $need('src/view/palette.js');
const { addLine, line, paint } = $need('src/view/room/trace.js');
const { signOf } = $need('src/twists/boss/keeper.js');
const { drawersOf } = $need('src/twists/drawers.js');
const { numbers } = $need('src/twists/numbers.js');
const { windOf } = $need('src/twists/strike.js');
const { bodySpring, bossLook, bossShown, drawPart, withBoss } = $need('src/twists/view/boss.js');
const { drawFrontSign, drawerBeat, drawersView } = $need('src/twists/view/drawers.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { boxAlong, createMemory, drawPlate, rimmed, swingIn } = $need('src/twists/view/signs.js');
const { withStrike } = $need('src/twists/view/strike.js');
const ROW_TOPS = numbers('0 57 98 139 182 223 268 348');
const ROWS = ROW_TOPS.length - 1;
const HALF = { wide: 112, right: 148, lap: 2 };
const SPINE = numbers('106 0 48 348');
const SIDES = [-1, 1];
const EYE_ROW = 3;
const MOVE = { every: 1, out: 0.42, slide: 0.36, pull: 0.2, shoot: 0.6, blow: 0.16, hang: 0.2, more: 0.14 };
const ORDER = numbers('2 5 3 6 4');
const SPRING = { rate: 20, damping: 0.5 };
const SQUASH = { wind: 0.12, blow: -0.16, rate: 24, damping: 0.45 };
const TREMBLE = { far: 0.045, rate: 31, step: 1.9 };
const INSIDE = { colour: COLOURS.bg, inset: 20, reach: 20 };
const SIGN = { grow: 0.95, lift: 1.55, half: 0.95, high: 0.5, clear: 0.1 };
const FLIP = { shut: 0.12, open: 0.26, thin: 0.04 };
const FALL = { seconds: 0.6, drop: 3.2, turn: 1.3 };
const NOD = { deep: 0.16, rate: 11 };
const SHAKE = { wide: 0.16, rate: 26, alpha: 0.5 };
const YES = { edge: COLOURS.ink, grow: SIGN.grow, alpha: 1 };
const NO = { edge: COLOURS.pale, grow: SIGN.grow, alpha: SHAKE.alpha };
const BEAT_GROW = 0.08;
const HEARD = {
note: { seconds: 0.12, type: 'triangle', volume: 0.14 },
notes: { base: 392, steps: numbers('2 6'), gap: 0.09 },
shut: { seconds: 0.05, volume: 0.22, highpass: 1800 },
fall: { to: 110, seconds: 0.4, type: 'triangle', volume: 0.14, from: 330 },
};
const THING = {
from: 0.6, out: 0.28, stand: 0.72, end: 0.5, front: 0.5, body: 0.72, plate: 0.92, width: 0.16, back: 2,
files: 4, apart: 1.3, file: 0.1, fileAlpha: 0.55, grip: 0.3, gripHalf: 0.42,
};
const isOpen = (room) => signOf(room) === null;
function idleOf({ time }, row) {
const turn = Math.floor(time / MOVE.every);
const isOut = time % MOVE.every < MOVE.out && ORDER[turn % ORDER.length] === row;
return isOut ? (turn % 2 ? 1 : -1) * MOVE.slide : 0;
}
function goalOf(rig, { row, side }) {
if (!rig.room) return 0;
const { wind, past } = windOf(rig.room);
if (past < MOVE.blow) return side * MOVE.shoot;
if (wind > 0) return wind * ROWS > row ? -side * MOVE.pull : 0;
if (isOpen(rig.room)) return side * (MOVE.hang + (row % 2) * MOVE.more);
return rig.calm ? 0 : idleOf(rig, row);
}
const HALVES = ROW_TOPS.slice(0, ROWS).flatMap((top, row) => SIDES.map((side) => ({
row, side, valueOf: bodySpring((rig) => goalOf(rig, { row, side }), SPRING),
box: [side < 0 ? 0 : HALF.right, top, HALF.wide, ROW_TOPS[row + 1] - top + HALF.lap],
})));
function trembleOf(rig, row) {
if (rig.calm || !rig.room || !isOpen(rig.room)) return 0;
return TREMBLE.far * Math.sin(rig.time * TREMBLE.rate + row * TREMBLE.step);
}
const shiftOf = (rig, { row, side, valueOf }) => valueOf(rig) + side * trembleOf(rig, row);
const squashOf = bodySpring((rig) => {
if (!rig.room) return 0;
const { wind, past } = windOf(rig.room);
return past < MOVE.blow ? SQUASH.blow : wind * SQUASH.wind;
}, SQUASH);
function drawInside(ctx, { unit, high }, shifts) {
ctx.beginPath();
for (let row = 0; row < ROWS; row += 1) {
const [left, right] = [shifts[2 * row], shifts[2 * row + 1]];
const top = Math.max(ROW_TOPS[row], INSIDE.inset);
const low = Math.min(ROW_TOPS[row + 1], ROW_TOPS[ROWS] - INSIDE.inset);
const from = Math.min(left, 0) - INSIDE.reach * unit;
const wide = Math.max(right, 0) + INSIDE.reach * unit - from;
if (left < 0 || right > 0) ctx.rect(from, top * unit - high / 2, wide, (low - top) * unit);
}
paint(ctx, INSIDE.colour);
}
function drawCabinet(ctx, picture) {
const shifts = HALVES.map((half) => shiftOf(picture.rig, half));
const squash = squashOf(picture.rig);
ctx.save();
ctx.scale(1 + squash, 1 - squash);
drawInside(ctx, picture, shifts);
drawPart(ctx, picture, SPINE);
let moved = 0;
HALVES.forEach(({ box }, i) => {
if (shifts[i] !== moved) ctx.translate(shifts[i] - moved, 0);
moved = shifts[i];
drawPart(ctx, picture, box);
});
ctx.restore();
}
function eyesOf(rig, eyes) {
const squash = squashOf(rig);
return eyes.map((eye, i) => {
const shift = shiftOf(rig, HALVES[2 * EYE_ROW + i]);
return eye.map(([left, top]) => [(left + shift) * (1 + squash), top * (1 - squash)]);
});
}
const KEEPER_LOOK = bossLook('keeper', { draw: drawCabinet, eyes: eyesOf });
const memoryOf = createMemory((room) => ({ key: signOf(room), was: null, since: Infinity, clock: 0, at: null, told: signOf(room) }));
function turnSign(memory, room) {
const key = signOf(room);
if (key === memory.key) return;
Object.assign(memory, { was: memory.key, key, since: 0 });
}
function step(room, seconds) {
const memory = memoryOf(room);
Object.assign(memory, { clock: memory.clock + seconds, since: memory.since + seconds });
turnSign(memory, room);
}
function ceilingAt(shape, left) {
const tops = edgesOf(shape)
.filter(([from, to]) => (from[0] - left) * (to[0] - left) <= 0 && from[0] !== to[0])
.map(([from, to]) => mix(from[1], to[1], (left - from[0]) / (to[0] - from[0])));
return tops.length ? Math.min(...tops) : -Infinity;
}
function placeOf({ shape }, [left, top]) {
const ceiling = Math.max(...[-SIGN.half, 0, SIGN.half].map((aside) => ceilingAt(shape, left + aside)));
return [left, Math.max(top - SIGN.lift, ceiling + SIGN.high + SIGN.clear)];
}
function answerOf(preview, key) {
const aimed = preview?.mark?.call;
if (aimed === undefined) return null;
return aimed === key ? 'yes' : 'no';
}
function beatOf(pen, room, key) {
const wanted = drawersOf(room).find((drawer) => drawer.key === key);
return wanted && !wanted.called ? drawerBeat(pen, room) : { pulse: 0, white: false };
}
function poseOf(pen, { room, preview }, { key, clock }) {
const answer = answerOf(preview, key);
const beat = beatOf(pen, room, key);
const sway = pen.calm ? 0 : 1;
if (answer === 'yes') return { ...YES, move: [0, sway * NOD.deep * Math.abs(Math.sin(clock * NOD.rate))] };
if (answer === 'no') return { ...NO, move: [sway * SHAKE.wide * Math.sin(clock * SHAKE.rate), 0] };
const edge = beat.white ? COLOURS.ink : foeColour(key);
return { edge, grow: SIGN.grow * (1 + beat.pulse * BEAT_GROW), alpha: 1, move: [0, 0] };
}
function drawFlap(ctx, sign, open) {
ctx.save();
ctx.translate(...sign.at);
ctx.scale(1, Math.max(FLIP.thin, open));
drawFrontSign(ctx, { ...sign, at: [0, 0] });
ctx.restore();
}
function drawFall(ctx, { was, since }, at) {
const done = since / FALL.seconds;
if (was === null || done >= 1) return;
ctx.save();
ctx.translate(at[0], at[1] + FALL.drop * done * done);
ctx.rotate(FALL.turn * done);
drawFrontSign(ctx, { at: [0, 0], key: was, grow: SIGN.grow, alpha: 1 - done });
ctx.restore();
}
function drawSign(pen, scene, memory) {
const { since, was, key, at } = memory;
const isShutting = !pen.calm && was !== null && since < FLIP.shut;
if (isShutting) return drawFlap(pen.ctx, { at, key: was, grow: SIGN.grow }, 1 - since / FLIP.shut);
const { move, ...pose } = poseOf(pen, scene, memory);
const open = pen.calm ? 1 : swingIn((since - FLIP.shut) / FLIP.open);
return drawFlap(pen.ctx, { ...pose, key, at: [at[0] + move[0], at[1] + move[1]] }, open);
}
function over(pen, scene) {
const memory = memoryOf(scene.room);
const shown = bossShown(pen, scene.room);
if (!shown) return;
if (!memory.at) memory.since = Math.min(memory.since, FLIP.shut);
memory.at = placeOf(scene.room, shown);
if (memory.key !== null) drawSign(pen, scene, memory);
else if (!pen.calm) drawFall(pen.ctx, memory, memory.at);
}
function playNotes(sound) {
const { base, steps, gap } = HEARD.notes;
sound.noise(HEARD.shut);
steps.forEach((note, i) => sound.tone(sound.note(note, base), { ...HEARD.note, delay: FLIP.shut + i * gap }));
}
function hear({ sound, layer }, event) {
const memory = memoryOf(layer.room);
if (event.type !== 'burst') return;
turnSign(memory, layer.room);
if (memory.told === memory.key || !memory.at) return;
memory.told = memory.key;
const { from, ...fall } = HEARD.fall;
if (memory.key === null) sound.tone(from, fall);
else playNotes(sound);
}
const SIGN_VIEW = { step, over, hear };
function reachOf(done, deep) {
const far = deep - THING.end;
if (done < THING.out) return mix(deep * THING.from, far, done / THING.out);
return mix(far, 0, smooth((done - THING.stand) / (1 - THING.stand)));
}
function drawFiles(ctx, tip, half) {
ctx.beginPath();
for (let i = 1; i <= THING.files; i += 1) {
const at = tip - THING.front - i * THING.apart;
addLine(ctx, [at, -half], [at, half]);
}
line(ctx, { colour: COLOURS.red, width: THING.file, alpha: THING.fileAlpha });
}
function drawLongDrawer({ ctx }, { deep, half, done }) {
const tip = reachOf(hold(done, 0, 1), deep);
const look = { face: COLOURS.wall, edge: COLOURS.red, width: THING.width };
const body = half * THING.body;
drawPlate(ctx, [[-THING.back, -body], [tip - THING.front, -body], [tip - THING.front, body], [-THING.back, body]], look);
drawFiles(ctx, tip, body - THING.width);
drawPlate(ctx, boxAlong([tip - THING.front / 2, 0], [1, 0], { long: THING.front, deep: 2 * half * THING.plate }), look);
ctx.beginPath();
ctx.moveTo(tip, -THING.gripHalf);
ctx.lineTo(tip + THING.grip, -THING.gripHalf);
ctx.lineTo(tip + THING.grip, THING.gripHalf);
ctx.lineTo(tip, THING.gripHalf);
rimmed(ctx, { colour: COLOURS.red, width: THING.width });
}
const keeperView = ({ title }) => inTurn(
withBoss(withStrike(drawersView(signOf), { drawThing: drawLongDrawer }), { title }),
SIGN_VIEW,
);
Object.assign($out, { KEEPER_LOOK, keeperView });
},
'src/twists/view/drawers.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawFrontSign });
const { drawFoeSign } = $need('src/view/cast/foe/index.js');
const { hold, mix } = $need('src/view/cast/springs.js');
const { COLOURS, foeColour } = $need('src/view/palette.js');
const { paint, traceLine, traceShape } = $need('src/view/room/trace.js');
const { drawersOf } = $need('src/twists/drawers.js');
const { boxAlong, createMemory, drawArrow, drawPlate, rimmed, swingIn } = $need('src/twists/view/signs.js');
const BAR = { width: 0.24 };
const FRONT = { long: 1.9, deep: 0.92, out: 0.5, side: 0.22, lift: 0.07, edge: 0.12, face: 0.9, jump: 1.16 };
const PAPER = 0.88;
const BEAT = { every: 1.4, move: 0.2, grow: 0.14, long: 0.45, white: 0.3 };
const QUIET = 0.4;
const TRAY = { deep: 0.85, edge: 0.1, wait: 0.08, slide: 0.2, back: 0.1 };
const ARROW = { clear: 0.85, long: 1.2, look: { colour: COLOURS.ink, width: 0.14 } };
const PARKED_PACE = 0.2;
const DIM_FACE = 0.3;
const FLASH_SECONDS = 0.18;
const HEARD = {
sparks: { count: 12, speed: 9, spread: 1.8 },
slide: { seconds: 0.16, volume: 0.3, highpass: 900, to: 3000 },
note: { seconds: 0.14, type: 'triangle', volume: 0.13 },
notes: { base: 392, steps: [0, 2], gap: 0.08 },
click: { seconds: 0.03, volume: 0.25, highpass: 2600 },
};
const memoryOf = createMemory(() => ({ clock: 0, flash: 0, sound: null, open: new Map(), onWay: false }));
const shifted = ([left, top], [wayX, wayY], far) => [left + wayX * far, top + wayY * far];
const alongOf = ({ normal: [wayX, wayY] }) => [-wayY, wayX];
const isLive = ({ called, left }) => called && left > 0;
const comingOf = (room, drawer) => room.foes.filter((foe) => foe.key === drawer.key && (foe.pace ?? 1) > PARKED_PACE);
function openOf(pen, memory, drawer) {
if (pen.calm) return isLive(drawer) ? 1 : 0;
return memory.open.get(drawer.key) ?? 0;
}
function beatOf(pen, memory, calls) {
if (!calls) return { pulse: 0, white: false };
if (pen.calm) return { pulse: 0, white: true };
const now = memory.clock % BEAT.every;
return { pulse: now < BEAT.long ? Math.sin((now / BEAT.long) * Math.PI) : 0, white: now < BEAT.white };
}
const drawerBeat = (pen, room) => beatOf(pen, memoryOf(room), true);
function roleOf(drawer, { wanted, isUsed }) {
if (wanted === undefined) return { calls: !isUsed && drawer.left > 0, isQuiet: false };
const isWanted = drawer.key === wanted;
return { calls: isWanted && !drawer.called && drawer.left > 0, isQuiet: wanted !== null && !isWanted };
}
const outOf = ({ normal }) => FRONT.out - FRONT.side * Math.abs(normal[0]);
const recoilOf = (open) => (Math.max(0, -open) * TRAY.slide * TRAY.back) / TRAY.wait;
function edgeOf({ left }, colour, isWhite) {
if (!left) return COLOURS.dim;
return isWhite ? COLOURS.ink : colour;
}
const alphaOf = ({ called }, { isQuiet }) => (isQuiet && !called ? QUIET : 1);
function lookOf(pen, scene, { drawer, role }) {
const memory = memoryOf(scene.room);
const open = openOf(pen, memory, drawer);
const isAimed = scene.preview?.mark?.call === drawer.key;
const beat = beatOf(pen, memory, role.calls);
const isFlash = memory.flash > 0 && drawer.called;
const colour = foeColour(drawer.key);
return {
drawer, colour, open, edge: edgeOf(drawer, colour, isAimed || beat.white || isFlash),
out: outOf(drawer) + recoilOf(open) - beat.pulse * BEAT.move, grow: isAimed ? FRONT.jump : 1 + beat.pulse * BEAT.grow,
alpha: isAimed ? 1 : alphaOf(drawer, role),
};
}
function drawTray(ctx, { drawer, colour, open }) {
const deep = TRAY.deep * swingIn(open);
const middle = shifted(drawer.middle, drawer.normal, deep / 2);
drawPlate(ctx, boxAlong(middle, alongOf(drawer), { long: FRONT.long, deep }), { face: COLOURS.bg, edge: colour, width: TRAY.edge });
}
function drawFront(ctx, look) {
const { drawer, colour, edge, out, grow, alpha } = look;
const middle = shifted(drawer.middle, drawer.normal, -out);
const corners = boxAlong(middle, alongOf(drawer), { long: FRONT.long * grow, deep: FRONT.deep * grow });
drawPlate(ctx, corners, { face: COLOURS.wall, edge, width: FRONT.edge, alpha });
traceShape(ctx, corners);
paint(ctx, colour, drawer.left ? PAPER * alpha : 0);
}
function drawFace(ctx, { drawer, colour, out, grow, alpha }) {
const at = shifted(drawer.middle, drawer.normal, -out - FRONT.lift * grow);
const paper = drawer.left ? colour : COLOURS.wall;
drawFoeSign(ctx, { at, size: FRONT.face * grow, paper, sector: 0, alpha: drawer.left ? alpha : DIM_FACE });
}
function drawBar(ctx, { drawer, edge, alpha }) {
traceLine(ctx, drawer.from, drawer.to);
rimmed(ctx, { colour: edge, width: BAR.width, alpha });
}
function drawDrawer(ctx, look) {
if (look.open > 0) drawTray(ctx, look);
drawFront(ctx, look);
drawBar(ctx, look);
drawFace(ctx, look);
}
function drawFrontSign(ctx, { at, key, ...more }) {
const colour = foeColour(key);
const look = { drawer: { middle: at, normal: [0, 1], left: 1 }, colour, edge: colour, out: 0, grow: 1, alpha: 1, ...more };
drawFront(ctx, look);
drawFace(ctx, look);
}
function floor(pen, scene, wantedOf) {
const drawers = drawersOf(scene.room);
const state = { wanted: wantedOf(scene.room), isUsed: drawers.some((drawer) => drawer.called) };
for (const drawer of drawers) drawDrawer(pen.ctx, lookOf(pen, scene, { drawer, role: roleOf(drawer, state) }));
}
function setOff({ x, y }, [left, top]) {
const far = Math.hypot(left - x, top - y);
if (far <= ARROW.clear) return null;
const at = (passed) => [mix(x, left, passed / far), mix(y, top, passed / far)];
return { from: at(ARROW.clear), to: at(Math.min(far, ARROW.clear + ARROW.long)) };
}
function aim(pen, { room, preview }) {
const drawer = drawersOf(room).find(({ key }) => key === preview.mark?.call);
if (!drawer) return;
const ways = room.foes.filter(({ key }) => key === drawer.key).map((foe) => setOff(foe, drawer.mouth));
for (const way of ways.filter(Boolean)) drawArrow(pen.ctx, way, ARROW.look);
}
function stepTray(memory, drawer, seconds) {
const now = memory.open.get(drawer.key) ?? 0;
const passed = seconds / TRAY.slide;
if (!isLive(drawer)) memory.open.set(drawer.key, Math.max(0, now - passed));
else memory.open.set(drawer.key, Math.min(1, (now || -TRAY.wait / TRAY.slide) + passed));
}
function step(room, seconds) {
const memory = memoryOf(room);
memory.clock += seconds;
memory.flash = Math.max(0, memory.flash - seconds);
const drawers = drawersOf(room);
for (const drawer of drawers) stepTray(memory, drawer, seconds);
const called = drawers.find(isLive);
const onWay = Boolean(called) && comingOf(room, called).length > 0;
if (memory.onWay && !onWay && called) memory.sound?.noise(HEARD.click);
memory.onWay = onWay;
}
function playSlide(sound) {
const { base, steps, gap } = HEARD.notes;
sound.noise(HEARD.slide);
steps.forEach((note, i) => sound.tone(sound.note(note, base), { ...HEARD.note, delay: i * gap }));
}
function hear({ effects, sound, layer }, event) {
if (event.type !== 'cut' || event.mark?.call === undefined) return;
const drawer = drawersOf(layer.room).find(({ key }) => key === event.mark.call);
const colour = foeColour(drawer.key);
const { count, ...sparks } = HEARD.sparks;
Object.assign(memoryOf(layer.room), { flash: FLASH_SECONDS, sound });
effects.burst(drawer.middle, count, { ...sparks, colour, dir: Math.atan2(drawer.normal[1], drawer.normal[0]) });
playSlide(sound);
}
const nobody = () => undefined;
const drawersView = (wantedOf = nobody) => ({ floor: (pen, scene) => floor(pen, scene, wantedOf), aim, step, hear });
const DRAWERS_VIEW = drawersView();
Object.assign($out, { drawerBeat, drawersView, DRAWERS_VIEW });
},
'src/twists/drawers.js': ($out, $need, $part, $here) => {
const { distance, rimOf, rimPoint, rimPosition, segmentDistance } = $need('src/core/geometry.js');
const { PLAIN } = $need('src/core/room/twists.js');
const { wallsOf } = $need('src/core/walls.js');
const { callTo } = $need('src/twists/flight.js');
const { setFree } = $need('src/twists/pace.js');
const { pressedOn } = $need('src/twists/spots.js');
const DRAWER = { width: 3.2, margin: 0.4, least: 1.8, mouth: 1.8 };
const ON_DRAWER = 0.05;
const FACE = 1.7;
const FRONT = 1.1;
const ROUNDING = 1e-9;
const sameOnRim = (length, one, other) => {
const gap = Math.abs(one - other) % length;
return Math.min(gap, length - gap);
};
function wallsAlong(rim) {
const { shape, marks } = rim;
const all = wallsOf(shape).map(({ from, normal }) => {
const i = shape.indexOf(from);
const to = shape[(i + 1) % shape.length];
const length = distance(from, to);
return { from, to, normal, length, start: marks[i], width: Math.min(DRAWER.width, length - DRAWER.margin) };
});
const long = all.filter((wall) => wall.length >= DRAWER.least);
return long.length ? long : all;
}
function spotsOn(wall, placed, wanted) {
const [least, most] = [wall.width / 2, wall.length - wall.width / 2];
const blocked = placed.filter((drawer) => drawer.wall === wall)
.map((drawer) => ({ at: drawer.at, reach: (drawer.wall.width + wall.width) / 2 }));
const edges = blocked.flatMap(({ at, reach }) => [at - reach, at + reach]);
return [least, most, wanted - wall.start, ...edges]
.filter((at) => at >= least && at <= most && blocked.every((other) => Math.abs(at - other.at) >= other.reach - ROUNDING))
.map((at) => ({ wall, at }));
}
function nearestSpot({ rim, walls, placed }, wanted) {
const spots = walls.flatMap((wall) => spotsOn(wall, placed, wanted));
const off = ({ wall, at }) => sameOnRim(rim.length, wall.start + at, wanted);
return spots.reduce((best, spot) => (off(spot) < off(best) ? spot : best));
}
function drawerOn(rim, key, { wall, at }) {
const point = (offset) => rimPoint(rim, wall.start + offset).slice(0, 2);
const middle = point(at);
const mouth = [middle[0] + wall.normal[0] * DRAWER.mouth, middle[1] + wall.normal[1] * DRAWER.mouth];
const ends = { from: point(at - wall.width / 2), to: point(at + wall.width / 2) };
return { key, ...ends, middle, normal: wall.normal, mouth, wall, at };
}
function create({ shape, spec }) {
const rim = rimOf(shape);
const ground = { rim, walls: wallsAlong(rim), placed: [] };
const keys = [...new Set(spec.foes.map((foe) => foe.key).filter((key) => key !== undefined))].sort((one, other) => one - other);
const start = rimPosition(rim, spec.start);
keys.forEach((key, i) => {
const wanted = (start + ((i + 1) / (keys.length + 1)) * rim.length) % rim.length;
ground.placed.push(drawerOn(rim, key, nearestSpot(ground, wanted)));
});
return { drawers: ground.placed, called: null };
}
const livingOf = (room, key) => room.foes.filter((foe) => foe.key === key).length;
const drawerAt = ({ own }, place) => own.drawers.find((drawer) => segmentDistance(place, drawer) <= ON_DRAWER);
function landing(room, paths) {
const found = drawerAt(room, paths[0].to);
if (!found || found.key === room.own.called || !livingOf(room, found.key)) return PLAIN.landing();
const plain = PLAIN.landing();
return { ...plain, patch: { ...plain.patch, own: { ...room.own, called: found.key } }, mark: { call: found.key } };
}
function step(room, seconds) {
const called = room.own.drawers.find((drawer) => drawer.key === room.own.called);
for (const foe of room.foes) {
if (called && foe.key === called.key) callTo(room, foe, { point: called.mouth, seconds });
else setFree(room, foe);
}
}
const drawersOf = (room) => room.own.drawers.map(({ key, from, to, middle, normal, mouth }) => (
{ key, from, to, middle, normal, mouth, called: key === room.own.called, left: livingOf(room, key) }
));
function over({ shape, own }) {
const top = Math.min(...shape.map(([, down]) => down));
const fronts = own.drawers.flatMap(({ from, to, normal }) => [from, to].map(([, down]) => top - down + normal[1] * FRONT));
return Math.max(0, ...fronts);
}
const links = (room, first, foe) => foe.key === room.own.called && PLAIN.links(room, first, foe);
const DRAWERS = {
...PLAIN,
name: 'drawers',
instead: 'link',
words: { title: 'DRAWERS', line: 'LAND ON A SIGN TO CALL ITS GHOSTS' },
advice: (room) => (livingOf(room, room.own.called) ? 'THEY BURST AS ONE. SQUEEZE THEM.' : null),
goal: 'CALL A COLOUR, FILL ITS RING',
ground: { ...PLAIN.ground, beside: FACE, below: FACE, rows: 2 },
over,
create,
step,
spotAt: pressedOn(drawerAt, FACE),
landing,
links,
};
Object.assign($out, { drawersOf, DRAWERS });
},
'src/twists/spots.js': ($out, $need, $part, $here) => {
const { distance, holds, rimPoint, rimPosition } = $need('src/core/geometry.js');
const FINGER = 0.6;
const pressedOn = (isOn, out) => (room, press) => {
const place = rimPoint(room.rim, rimPosition(room.rim, press)).slice(0, 2);
const isNear = distance(place, press) <= FINGER + (holds(room.shape, press) ? 0 : out);
return isNear && isOn(room, place) ? place : null;
};
Object.assign($out, { pressedOn });
},
'src/twists/boss/keeper.js': ($out, $need, $part, $here) => {
const { keyOfLetter } = $need('src/core/levels.js');
const { release } = $need('src/core/room/twists.js');
const { gapTo, wallsOf } = $need('src/core/walls.js');
const { DRAWERS, drawersOf } = $need('src/twists/drawers.js');
const { turnRuns } = $need('src/twists/turn.js');
const { bossOf, heroAt, laneOf } = $need('src/twists/boss/boss.js');
const GROUPS = 2;
const ASIDE = 0.6;
const signsOf = ({ spec }) => [...(spec.plan?.signs ?? 'a')].map(keyOfLetter);
const signOf = (room) => signsOf(room).find((key) => [...room.foes, ...room.stock].some((foe) => foe.key === key)) ?? null;
function step(room) {
const [next] = room.stock;
const out = new Set(room.foes.filter((foe) => !foe.boss).map((foe) => foe.key));
if (!next || turnRuns(room) || out.size >= GROUPS) return;
const { mouth, normal } = drawersOf(room).find(({ key }) => key === next.key);
room.stock.filter(({ key }) => key === next.key).forEach((foe, i) => {
const aside = (i % 2 ? 1 : -1) * ASIDE;
release(room, foe, [mouth[0] - normal[1] * aside, mouth[1] + normal[0] * aside]);
});
}
function partsOf(room) {
const gaps = wallsOf(room.shape).map((wall) => ({ wall, gap: Math.abs(gapTo(wall, heroAt(room))) }));
const { wall } = gaps.reduce((best, one) => (one.gap < best.gap ? one : best));
return laneOf(room, wall.normal);
}
const isWanted = (room, { key }) => key === room.own.called && key === signOf(room);
const HELD = { ...DRAWERS, opens: (room, foe) => foe.boss || isWanted(room, foe) };
const isCalled = (room) => signOf(room) !== null && room.own.called === signOf(room);
const KEEPER = bossOf(HELD, {
name: 'keeper',
words: { title: 'THE KEEPER', line: 'LAND ON THE SIGN THAT IT WEARS' },
advice: (room) => (isCalled(room) ? 'NOW SQUEEZE THE GHOSTS YOU CALLED' : null),
opens: (room) => signOf(room) === null,
step,
partsOf,
});
Object.assign($out, { signOf, KEEPER });
},
'src/twists/view/bosses/jaws.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawJaw });
const { createSpring, follow, mix, smooth } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { line, paint, traceLine, traceShape } = $need('src/view/room/trace.js');
const { TIGHT, mouthOf } = $need('src/twists/boss/jaws.js');
const { gatesOf } = $need('src/twists/gates.js');
const { sidesOf } = $need('src/twists/sides.js');
const { windOf } = $need('src/twists/strike.js');
const { bodySpring, bossLook, bossShown, drawPart, withBoss } = $need('src/twists/view/boss.js');
const { GATES_VIEW } = $need('src/twists/view/gates.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { createMemory, drawInside } = $need('src/twists/view/signs.js');
const { withStrike } = $need('src/twists/view/strike.js');
const HALF = { wide: 155, high: 348 };
const HALVES = [{ box: [0, 0, HALF.wide, HALF.high], side: -1 }, { box: [HALF.wide, 0, HALF.wide, HALF.high], side: 1 }];
const OUT = { shut: -0.127, open: 0.273, wide: 0.46 };
const MOTION = { rate: 12, damping: 0.55 };
const SNAP = { seconds: 0.45, held: 0.35, shake: 0.13, rate: 70 };
const THROAT = { colour: COLOURS.bg, high: 1.25 };
const CORE = { wide: 0.5, high: 1.15, closed: 0.5, least: 0.05, beat: 0.1, rate: 9 };
const CORE_LAYERS = [
{ size: 1, colour: COLOURS.red },
{ size: 0.68, colour: COLOURS.amber },
{ size: 0.34, colour: COLOURS.ink },
];
const LINE = { width: 0.07, alpha: 0.5, flash: 0.45, past: 0.02 };
const LINE_MOTION = { rate: 11, damping: 0.6 };
const OPENED = 0.3;
const SIDES = ['left', 'right'];
const SOUND = {
crack: { seconds: 0.1, volume: 0.5, highpass: 900, lowpass: 7000 },
clack: { pitch: 1700, look: { to: 220, seconds: 0.08, type: 'square', volume: 0.16 } },
};
const JAW = { teeth: 4, nose: 0.5, from: 0.6, bite: 0.14, leave: 0.6, behind: 1, fill: 0.55 };
const mouthSpring = bodySpring((rig) => mouthOf(rig.room), MOTION);
function poseOf(rig) {
const rest = mix(OUT.open, OUT.shut, mouthSpring(rig));
const { wind, past } = windOf(rig.room);
if (wind > 0) return { out: mix(rest, OUT.wide, smooth(wind)), aside: 0 };
const done = past / SNAP.seconds;
if (rig.calm || done >= 1) return { out: rest, aside: 0 };
const back = smooth((done - SNAP.held) / (1 - SNAP.held));
return { out: mix(OUT.shut, rest, back), aside: SNAP.shake * Math.sin(past * SNAP.rate) * (1 - done) };
}
function drawCore(ctx, rig, aside) {
const open = 1 - mouthSpring(rig);
if (open < CORE.least) return;
const beat = rig.calm ? 0 : CORE.beat * Math.sin(rig.time * CORE.rate);
const grown = mouthOf(rig.room) > 0 ? CORE.closed : 1;
for (const { size, colour } of CORE_LAYERS) {
const [wide, high] = [CORE.wide * open * grown * size * (1 + beat), CORE.high * grown * size];
traceShape(ctx, [[aside, -high], [aside + wide, 0], [aside, high], [aside - wide, 0]]);
paint(ctx, colour);
}
}
function drawThroat(ctx, { out, aside }) {
if (out <= 0) return;
ctx.beginPath();
ctx.rect(aside - out, -THROAT.high, 2 * out, 2 * THROAT.high);
paint(ctx, THROAT.colour);
}
function drawMouth(ctx, picture) {
const pose = poseOf(picture.rig);
const { out, aside } = pose;
drawThroat(ctx, pose);
drawCore(ctx, picture.rig, aside);
for (const { box, side } of HALVES) {
ctx.save();
ctx.translate(aside + side * out, 0);
drawPart(ctx, picture, box);
ctx.restore();
}
}
function eyesOf(rig, eyes) {
const { out, aside } = poseOf(rig);
return eyes.map((eye, i) => eye.map(([across, down]) => [across + aside + HALVES[i].side * out, down]));
}
const JAWS_LOOK = bossLook('jaws', { draw: drawMouth, eyes: eyesOf });
function goalsOf(room) {
const [start, end] = sidesOf(room);
const reach = (end - start) * TIGHT;
const gates = gatesOf(room);
const fixed = { left: (start + end - reach) / 2, right: (start + end + reach) / 2 };
const lit = { left: gates.left >= fixed.left - LINE.past, right: gates.right <= fixed.right + LINE.past };
if (lit.left === lit.right) return { at: fixed, lit };
const at = lit.left ? { left: gates.left, right: gates.left + reach } : { left: gates.right - reach, right: gates.right };
return { at, lit };
}
const memoryOf = createMemory((room) => {
const { at } = goalsOf(room);
return { opened: null, springs: { left: createSpring(at.left), right: createSpring(at.right) } };
});
const heightsOf = ({ shape }) => {
const downs = shape.map(([, down]) => down);
return [Math.min(...downs), Math.max(...downs)];
};
function drawGoals(pen, room) {
const { at, lit } = goalsOf(room);
const { springs } = memoryOf(room);
const [top, bottom] = heightsOf(room);
drawInside(pen.ctx, room.shape, () => {
for (const side of SIDES.filter((one) => !lit[one])) {
const across = pen.calm ? at[side] : springs[side].value;
traceLine(pen.ctx, [across, top], [across, bottom]);
line(pen.ctx, { colour: pen.colour, width: LINE.width, alpha: LINE.alpha });
}
});
}
function drawWhite(pen, room, { places, left }) {
const [top, bottom] = heightsOf(room);
drawInside(pen.ctx, room.shape, () => {
for (const across of places) {
traceLine(pen.ctx, [across, top], [across, bottom]);
line(pen.ctx, { colour: COLOURS.ink, width: LINE.flash * left, alpha: left });
}
});
}
function drawMarks(pen, { room }) {
const { opened, springs } = memoryOf(room);
if (opened !== null) {
const left = 1 - opened / OPENED;
if (!pen.calm && left > 0) drawWhite(pen, room, { places: SIDES.map((side) => springs[side].value), left });
} else if (mouthOf(room) > 0 && bossShown(pen, room)) drawGoals(pen, room);
}
function stepMarks(room, seconds) {
const memory = memoryOf(room);
if (memory.opened !== null) {
memory.opened += seconds;
return;
}
const { at } = goalsOf(room);
for (const side of SIDES) follow(memory.springs[side], at[side], { ...LINE_MOTION, seconds });
}
function hearMarks({ sound, layer: { room } }, { type }) {
if (type !== 'cut' || mouthOf(room) > 0) return;
const memory = memoryOf(room);
if (memory.opened !== null) return;
memory.opened = 0;
sound.noise(SOUND.crack);
sound.tone(SOUND.clack.pitch, SOUND.clack.look);
}
const MARKS = { floor: drawMarks, step: stepMarks, hear: hearMarks };
function biteOf(done) {
if (done < JAW.bite) return mix(JAW.from, 1, done / JAW.bite);
return 1 - smooth((done - JAW.leave) / (1 - JAW.leave));
}
function drawJaw({ ctx }, { deep, half, way, done }) {
const front = deep * biteOf(done);
const points = JAW.teeth * 2;
const tipAt = way[0] > 0 ? 1 : 0;
const teeth = Array.from({ length: points + 1 }, (_, i) => [i % 2 === tipAt ? front : front - JAW.nose, -half + (2 * half * i) / points]);
traceShape(ctx, [[-JAW.behind, -half], ...teeth, [-JAW.behind, half]]);
paint(ctx, COLOURS.red, JAW.fill);
}
const jawsView = (words) => withBoss(withStrike(inTurn(GATES_VIEW, MARKS), { drawThing: drawJaw }), words);
Object.assign($out, { JAWS_LOOK, jawsView });
},
'src/twists/view/gates.js': ($out, $need, $part, $here) => {
const { radiusOf } = $need('src/core/room/rules.js');
const { hold, mix } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { drawCross, line, paint, traceLine, traceShape } = $need('src/view/room/trace.js');
const { gateAt, gatesOf, handleOf, heldOf, nextGate } = $need('src/twists/gates.js');
const { boxAlong, chevronAt, createMemory, drawInside, drawPlate, rimmed } = $need('src/twists/view/signs.js');
const INWARD = { left: 1, right: -1 };
const SIDES = Object.keys(INWARD);
const RAIL = { width: 0.34 };
const KNOB = { near: 0.05, far: 0.9, high: 1.5, edge: 0.1 };
const PRINT = { high: 0.86, ahead: 0.21 };
const BEAT = { every: 1.4, seconds: 0.4, move: 0.15, white: 0.2 };
const GRIP = { half: 0.7 };
const BAR = { width: 0.32 };
const SLAM = { wind: 0.04, back: 0.14, run: 0.11, speed: 3, flash: 0.24, shake: 0.18, jump: 0.16, rate: 52, push: 0.2 };
const HIT = SLAM.wind + SLAM.run;
const SHAKE = { seconds: 0.2, reach: 0.1, rate: 80 };
const LATCH = { past: 0.75, out: 0.08, rim: 0.16 };
const COMING = { width: 0.12 };
const CLICK_AFTER = 0.05;
const CROSS = { reach: 0.34, width: 0.18, edge: 0.14 };
const SOUND = {
slide: { seconds: HIT, volume: 0.3, highpass: 60, lowpass: 500, to: 2400 },
crash: { seconds: 0.2, volume: 0.44, highpass: 40, lowpass: 2600, to: 160, delay: HIT },
thud: { pitch: 82, look: { to: 38, seconds: 0.34, type: 'sine', volume: 0.42, delay: HIT } },
latch: { pitch: 1900, look: { to: 700, seconds: 0.05, type: 'square', volume: 0.07, delay: HIT + CLICK_AFTER } },
knock: { pitch: 140, look: { to: 90, seconds: 0.09, type: 'triangle', volume: 0.2 } },
kick: 6,
};
const memoryOf = createMemory(() => ({ age: 0, used: false, moves: {}, shake: {} }));
const spanOf = (values) => [Math.min(...values), Math.max(...values)];
const heightsOf = ({ shape }) => spanOf(shape.map(([, down]) => down));
function wallAt(pieces, height) {
const piece = pieces.find(([from, to]) => (from[1] - height) * (to[1] - height) <= 0 && from[1] !== to[1]);
if (!piece) return null;
const [from, to] = piece;
return mix(from[0], to[0], (height - from[1]) / (to[1] - from[1]));
}
function handleLook(room, side) {
const pieces = handleOf(room, side);
if (!pieces.length) return null;
const [top, bottom] = spanOf(pieces.flat().map(([, down]) => down));
const middle = (top + bottom) / 2;
const walls = [-GRIP.half, 0, GRIP.half].map((off) => wallAt(pieces, middle + off)).filter((across) => across !== null);
const out = side === 'left' ? Math.min(...walls) : Math.max(...walls);
return { side, way: INWARD[side], pieces, middle, out };
}
function beatOf({ calm }, { used, age }) {
if (used) return { shift: 0, lit: false };
if (calm) return { shift: 0, lit: true };
const now = age % BEAT.every;
return { shift: BEAT.move * Math.sin(Math.PI * hold(now / BEAT.seconds, 0, 1)), lit: now < BEAT.white };
}
function shakeOf({ calm }, { shake }, side) {
const left = shake[side] ?? 0;
return calm || left <= 0 ? 0 : SHAKE.reach * Math.sin(left * SHAKE.rate);
}
function pushOf({ calm }, { moves }, side) {
const age = moves[side]?.age ?? Infinity;
return calm ? 0 : SLAM.push * (1 - hold(age / (HIT + SLAM.shake), 0, 1));
}
function drawRail({ ctx, colour }, { pieces }, shift) {
ctx.lineCap = 'round';
for (const [from, to] of pieces) {
traceLine(ctx, [from[0] + shift, from[1]], [to[0] + shift, to[1]]);
rimmed(ctx, { colour, width: RAIL.width });
}
ctx.lineCap = 'butt';
}
function drawKnob({ ctx, colour }, { way, out, middle }, { shift, lit }) {
const centre = [out + shift - (way * (KNOB.near + KNOB.far)) / 2, middle];
const corners = boxAlong(centre, [way, 0], { long: KNOB.far - KNOB.near, deep: KNOB.high });
drawPlate(ctx, corners, { face: colour, edge: lit ? COLOURS.ink : colour, width: KNOB.edge });
traceShape(ctx, chevronAt([centre[0] + way * PRINT.ahead, middle], [way, 0], PRINT.high));
paint(ctx, COLOURS.bg);
}
function jumpOf(since) {
const left = 1 - since / SLAM.shake;
return left <= 0 ? 0 : SLAM.jump * left * Math.abs(Math.sin(since * SLAM.rate));
}
function shownAt(pen, room, side) {
const to = gatesOf(room)[side];
const move = memoryOf(room).moves[side];
if (!move || pen.calm) return to;
const way = INWARD[side];
if (move.age < SLAM.wind) return move.from - way * SLAM.back * Math.sin((Math.PI * move.age) / SLAM.wind);
if (move.age < HIT) return mix(move.from, to, ((move.age - SLAM.wind) / SLAM.run) ** SLAM.speed);
return to - way * jumpOf(move.age - HIT);
}
function hasMoved(room, side) {
const [left, right] = spanOf(room.shape.map(([across]) => across));
return Math.abs(gatesOf(room)[side] - (side === 'left' ? left : right)) > KNOB.near;
}
const stripOf = ([from, to], [top, bottom]) => [[from, top], [to, top], [to, bottom], [from, bottom]];
function glowOf({ calm }, { age = Infinity } = {}) {
const since = age - HIT;
return calm || since < 0 || since > SLAM.flash ? 0 : 1 - since / SLAM.flash;
}
function latchOf(room, side) {
const held = heldOf(room).find(({ gate }) => gate === side);
if (!held) return null;
const half = (radiusOf(held.foe) + LATCH.past) * held.part;
return [held.foe.y - half, held.foe.y + half];
}
function drawLatch({ ctx }, { at, way }, span) {
traceShape(ctx, stripOf([at - way * BAR.width, at + way * LATCH.out], span));
line(ctx, { colour: COLOURS.bg, width: LATCH.rim });
paint(ctx, COLOURS.ink);
}
function drawGate(pen, room, { side, way }) {
if (!hasMoved(room, side)) return;
const { ctx, colour } = pen;
const move = memoryOf(room).moves[side];
const at = shownAt(pen, room, side);
const glow = glowOf(pen, move);
const latch = (move?.age ?? Infinity) < HIT && !pen.calm ? null : latchOf(room, side);
drawInside(ctx, room.shape, () => {
traceShape(ctx, stripOf([at - way * BAR.width, at], heightsOf(room)));
paint(ctx, colour);
if (glow > 0) paint(ctx, COLOURS.ink, glow);
if (latch) drawLatch(pen, { at, way }, latch);
});
}
const aimedAt = ({ preview, room }) => (preview?.paths.length ? gateAt(room, preview.paths[0].to) : null);
function blockedSide(scene) {
const side = aimedAt(scene);
return side && !scene.preview.mark && nextGate(scene.room, side) === null ? side : null;
}
function floor(pen, scene) {
const { room } = scene;
const memory = memoryOf(room);
const handles = SIDES.map((side) => handleLook(room, side)).filter(Boolean);
for (const handle of handles) drawGate(pen, room, handle);
const beat = beatOf(pen, memory);
for (const handle of handles) {
const moved = shakeOf(pen, memory, handle.side) + handle.way * pushOf(pen, memory, handle.side);
drawRail(pen, handle, moved);
const lit = beat.lit || scene.preview?.mark?.gate === handle.side;
drawKnob(pen, handle, { lit, shift: handle.way * beat.shift + moved });
}
}
function over(pen, scene) {
if (blockedSide(scene)) drawCross(pen.ctx, scene.preview.paths[0].to, { ...CROSS, colour: COLOURS.ink });
}
function aim(pen, { preview, room }) {
const { mark, after } = preview;
if (!mark?.gate) return;
const { ctx } = pen;
const [at, way] = [mark.to, INWARD[mark.gate]];
const [top, bottom] = heightsOf(room);
drawInside(ctx, room.shape, () => {
traceLine(ctx, [at, top], [at, bottom]);
line(ctx, { colour: COLOURS.ink, width: COMING.width });
const latch = latchOf(after, mark.gate);
if (latch) drawLatch(pen, { at, way }, latch);
});
}
const ageBy = (memory, seconds) => {
memory.age += seconds;
for (const move of Object.values(memory.moves)) move.age += seconds;
for (const side of Object.keys(memory.shake)) memory.shake[side] -= seconds;
};
const step = (room, seconds) => ageBy(memoryOf(room), seconds);
function hearSlam({ sound, effects, layer: { room } }, { gate, from }) {
const memory = memoryOf(room);
memory.used = true;
memory.moves[gate] = { from, age: 0 };
sound.noise(SOUND.slide);
sound.noise(SOUND.crash);
sound.tone(SOUND.thud.pitch, SOUND.thud.look);
if (latchOf(room, gate)) sound.tone(SOUND.latch.pitch, SOUND.latch.look);
effects.kick([INWARD[gate], 0], SOUND.kick);
}
function hearKnock({ sound, layer: { room } }, side) {
memoryOf(room).shake[side] = SHAKE.seconds;
sound.tone(SOUND.knock.pitch, SOUND.knock.look);
}
function hear(scene, { type, mark, paths }) {
if (type !== 'cut') return;
if (mark?.gate) {
hearSlam(scene, mark);
return;
}
const { room } = scene.layer;
const side = gateAt(room, paths[0].to);
if (side && nextGate(room, side) === null) hearKnock(scene, side);
}
const GATES_VIEW = { floor, aim, over, step, hear };
Object.assign($out, { GATES_VIEW });
},
'src/twists/gates.js': ($out, $need, $part, $here) => {
Object.assign($out, { gateAt, handleOf, nextGate });
const { edgesOf, reach } = $need('src/core/geometry.js');
const { radiusOf } = $need('src/core/room/rules.js');
const { PLAIN } = $need('src/core/room/twists.js');
const { setFree } = $need('src/twists/pace.js');
const { sidesOf } = $need('src/twists/sides.js');
const { pressedOn } = $need('src/twists/spots.js');
const HANDLE = 1.8;
const TAB = 1.2;
const GAP = 0.25;
const LEAST_MOVE = 0.3;
const HOLD = { seconds: 4, pace: 0.08 };
const PAST = 1;
const LEVEL = 1e-6;
const INWARD = { left: 1, right: -1 };
const spanOf = (values) => [Math.min(...values), Math.max(...values)];
const heightOf = ({ shape }) => spanOf(shape.map(([, down]) => down));
const clamp01 = (value) => Math.max(0, Math.min(1, value));
function gripOf(room) {
const [top, bottom] = heightOf(room);
const middle = (top + bottom) / 2;
return [middle - HANDLE, middle + HANDLE];
}
function sideAt({ shape }, [across, down]) {
const [left, right] = [-1, 1].map((way) => reach(shape, [across, down], [way, 0]));
return left < right ? 'left' : 'right';
}
function pieceOf([from, to], [top, bottom]) {
const fall = to[1] - from[1];
if (Math.abs(fall) < LEVEL) return null;
const [start, end] = spanOf([(top - from[1]) / fall, (bottom - from[1]) / fall].map(clamp01));
return end - start < LEVEL ? null : [start, end].map((part) => [from[0] + (to[0] - from[0]) * part, from[1] + fall * part]);
}
const gatesOf = ({ own: { left, right } }) => ({ left, right });
const heldOf = ({ foes, own }) => own.held
.map(({ id, seconds, gate }) => ({ foe: foes.find((foe) => foe.id === id), part: seconds / HOLD.seconds, gate }))
.filter(({ foe }) => foe);
function gateAt(room, point) {
const [top, bottom] = gripOf(room);
const onHandle = point[1] >= top - LEVEL && point[1] <= bottom + LEVEL;
return onHandle ? sideAt(room, point) : null;
}
function handleOf(room, side) {
const grip = gripOf(room);
const pieces = edgesOf(room.shape).map((edge) => pieceOf(edge, grip)).filter(Boolean);
return pieces.filter(([from, to]) => sideAt(room, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]) === side);
}
function moveOf(room, side) {
const gapTo = (foe) => INWARD[side] * (foe.x - room.own[side]) - radiusOf(foe) - GAP;
const caught = room.foes.reduce((best, foe) => (best && gapTo(best) <= gapTo(foe) ? best : foe), null);
return { move: caught ? gapTo(caught) : 0, caught };
}
function nextGate(room, side) {
const { move } = moveOf(room, side);
return move < LEAST_MOVE ? null : room.own[side] + INWARD[side] * move;
}
function gateLine(room, at) {
const [top, bottom] = heightOf(room);
return { from: [at, top - PAST], to: [at, bottom + PAST], dir: [0, 1] };
}
function heldAfter(room, gate) {
const { caught } = moveOf(room, gate);
const others = room.own.held.filter((one) => one.id !== caught.id && one.gate !== gate);
return [...others, { id: caught.id, seconds: HOLD.seconds, gate }];
}
function landing(room, [{ to: point }]) {
const gate = gateAt(room, point);
const to = gate && nextGate(room, gate);
if (to === null) return PLAIN.landing();
return {
lines: [gateLine(room, to)],
patch: { ...PLAIN.landing().patch, own: { ...room.own, [gate]: to, held: heldAfter(room, gate) } },
mark: { gate, from: room.own[gate], to },
};
}
function step(room, seconds) {
if (!room.own.held.length) return;
const held = room.own.held.map((one) => ({ ...one, seconds: one.seconds - seconds })).filter((one) => one.seconds > 0);
room.own = { ...room.own, held };
for (const foe of room.foes) {
if (held.some(({ id }) => id === foe.id)) foe.pace = HOLD.pace;
else setFree(room, foe);
}
}
function create(room) {
const [left, right] = sidesOf(room);
return { left, right, held: [] };
}
const GATES = {
...PLAIN,
name: 'gates',
words: { title: 'GATES', line: 'LAND ON A HANDLE TO SHUT ITS GATE' },
advice: (room) => (heldOf(room).length ? 'THE GATE HOLDS A GHOST. SQUEEZE IT.' : null),
ground: { ...PLAIN.ground, beside: TAB, rows: 2 },
create,
step,
spotAt: pressedOn(gateAt, TAB),
landing,
};
Object.assign($out, { gatesOf, heldOf, GATES });
},
'src/twists/boss/jaws.js': ($out, $need, $part, $here) => {
const { GATES, gatesOf } = $need('src/twists/gates.js');
const { sidesOf } = $need('src/twists/sides.js');
const { beyondOf } = $need('src/twists/strike.js');
const { bossOf } = $need('src/twists/boss/boss.js');
const TIGHT = 0.45;
const BITE = 0.3;
const [RIGHT, LEFT] = [[1, 0], [-1, 0]];
function wayBetween(room) {
const [left, right] = sidesOf(room);
const gates = gatesOf(room);
return (gates.right - gates.left) / (right - left);
}
const mouthOf = (room) => Math.max(0, (wayBetween(room) - TIGHT) / (1 - TIGHT));
const between = (room, [from, to]) => beyondOf({ shape: beyondOf(room, { at: [from, 0], into: RIGHT }) }, { at: [to, 0], into: LEFT });
function partsOf(room) {
const { left, right } = gatesOf(room);
const bite = (right - left) * BITE;
const middle = (left + right) / 2;
const isAtSide = Math.min(room.hero.x - left, right - room.hero.x) < bite;
const [first, second] = isAtSide ? [[left, left + bite], [right - bite, right]] : [[left + bite, middle], [middle, right - bite]];
return [{ shape: between(room, first), way: RIGHT }, { shape: between(room, second), way: LEFT }];
}
const NEXT = [null, 'NOW SHUT THE OTHER GATE TOO', 'BURST THE GHOST AT THE GATE. SHUT IT AGAIN.'];
function advice(room) {
if (mouthOf(room) === 0) return null;
const [left, right] = sidesOf(room);
const gates = gatesOf(room);
return NEXT[[gates.left > left, gates.right < right].filter(Boolean).length];
}
const JAWS = bossOf(GATES, {
name: 'jaws',
words: { title: 'THE JAWS', many: true, line: 'SHUT BOTH GATES UP TO THE LINES' },
advice,
opens: (room) => mouthOf(room) === 0,
partsOf,
});
Object.assign($out, { TIGHT, mouthOf, JAWS });
},
'src/twists/view/bosses/guard.js': ($out, $need, $part, $here) => {
Object.assign($out, { guardLook });
const { sizeOf } = $need('src/core/room.js');
const { hold, smooth } = $need('src/view/cast/springs.js');
const { landedOf } = $need('src/view/cast/foe/rig.js');
const { COLOURS } = $need('src/view/palette.js');
const { TURN, line } = $need('src/view/room/trace.js');
const { bossIn } = $need('src/twists/boss/boss.js');
const { numbers } = $need('src/twists/numbers.js');
const { windOf } = $need('src/twists/strike.js');
const { bossLook, bossShown, drawPart } = $need('src/twists/view/boss.js');
const BOX = numbers('121 0 106 277');
const LEGS = [
{ part: numbers('0 0 127 277'), hip: 121, side: -1 },
{ part: numbers('221 0 127 277'), hip: 227, side: 1 },
];
const BOX_MIDDLE = 119;
const NARROW = 0.86;
const WALK = { rest: 0.035, fast: 0.08, full: 2.6, beat: 0.7 };
const BOB = { high: 0.06, rate: 3 };
const WIND = { turn: 0.17, rise: 0.26 };
const STAMP = { seconds: 0.45, drop: 0.24, stretch: 0.13, turn: 0.07 };
const MASK = 0.72;
const SNAP = { delay: 0.12, seconds: 0.22, high: 1.3, grow: 0.9, fade: 3, flash: 0.16 };
const LANDED = 0.75;
const LOCKED = LANDED + SNAP.delay + SNAP.seconds;
const CLICK = [
{ seconds: 0.05, volume: 0.4, highpass: 1800, lowpass: 9000 },
{ seconds: 0.12, volume: 0.3, highpass: 100, lowpass: 900 },
];
const RING = { seconds: 0.35, from: 0.9, grow: 1.6, width: 0.14 };
const BLOW = { low: 1.3, flat: 0.32, from: 1.6, grow: 2.2, width: 0.14 };
function snapOf(rig) {
if (rig.calm) return 1;
return hold((landedOf(rig) - SNAP.delay) / SNAP.seconds, 0, 1);
}
function strikeAct({ room, calm }) {
const { wind, past } = windOf(room);
if (calm) return { wind: Math.ceil(wind), stamp: 0 };
return { wind: smooth(wind), stamp: Math.max(0, 1 - past / STAMP.seconds) ** 2 };
}
function walkOf({ room, foe, wave, calm }) {
if (calm) return 0;
const pace = Math.min(1, (foe.speed * room.heat) / WALK.full);
return (WALK.rest + WALK.fast * pace) * Math.sin(wave * WALK.beat);
}
function stanceOf(rig) {
const { wind, stamp } = strikeAct(rig);
const bob = rig.calm ? 0 : BOB.high * Math.sin(rig.time * BOB.rate);
return {
lift: stamp * STAMP.drop - wind * WIND.rise + bob,
stretch: 1 + stamp * STAMP.stretch,
walk: walkOf(rig),
turn: wind * WIND.turn - stamp * STAMP.turn,
};
}
function drawSide(ctx, picture, { leg, stance }) {
const { unit, wide, high } = picture;
const [left, top] = [leg.hip * unit - wide / 2, BOX_MIDDLE * unit - high / 2];
ctx.save();
ctx.translate(left, top + stance.lift);
ctx.rotate(stance.walk + leg.side * stance.turn);
ctx.scale(NARROW, stance.stretch);
ctx.translate(-left, -top);
drawPart(ctx, picture, leg.part);
ctx.restore();
}
function drawSpiderBody(ctx, picture) {
const stance = stanceOf(picture.rig);
for (const leg of LEGS) drawSide(ctx, picture, { leg, stance });
ctx.save();
ctx.translate(0, stance.lift);
drawPart(ctx, picture, BOX);
ctx.restore();
}
const lensAt = (rig, eyes) => {
const { lift } = stanceOf(rig);
return eyes.map((eye) => eye.map(([left, top]) => [left, top + lift]));
};
const BODY = bossLook('spider', { draw: drawSpiderBody, eyes: lensAt });
const SPIDER = { wide: 4.2, pixels: 320, rows: 277 };
const BOX_HIGH = ((BOX_MIDDLE - SPIDER.rows / 2) * SPIDER.wide) / SPIDER.pixels;
const BOX_HALF = 0.66;
const boxHigh = (rig) => BOX_HIGH + stanceOf(rig).lift;
function onBox(ctx, rig, draw) {
const done = snapOf(rig);
const left = 1 - done;
const size = sizeOf(rig.foe);
const scale = MASK * (1 + SNAP.grow * left * left);
ctx.save();
ctx.globalAlpha *= Math.min(1, done * SNAP.fade);
ctx.translate(0, (boxHigh(rig) - SNAP.high * (1 - done * done)) / size);
ctx.scale(scale, scale);
draw();
ctx.restore();
}
function flashOf(rig) {
const since = landedOf(rig) - SNAP.delay - SNAP.seconds;
return rig.calm || since < 0 ? 0 : Math.max(0, 1 - since / SNAP.flash);
}
function flashLock(ctx, rig, mask) {
const white = flashOf(rig);
if (!white) return;
ctx.save();
ctx.globalAlpha *= white;
ctx.fillStyle = COLOURS.ink;
mask.flash(ctx, rig);
ctx.restore();
}
const isOn = (rig, mask) => mask.ready() && snapOf(rig) > 0;
function traceBox(ctx, rig) {
const unit = 1 / sizeOf(rig.foe);
ctx.save();
ctx.scale(unit, unit);
ctx.beginPath();
ctx.rect(-BOX_HALF, boxHigh(rig) - BOX_HALF, 2 * BOX_HALF, 2 * BOX_HALF);
ctx.restore();
}
function flashBoth(ctx, rig, mask) {
traceBox(ctx, rig);
ctx.fill();
if (isOn(rig, mask)) onBox(ctx, rig, () => mask.flash(ctx, rig));
}
function wearBoth(ctx, rig, mask) {
BODY.wear(ctx, rig);
if (!isOn(rig, mask)) return;
onBox(ctx, rig, () => {
mask.wear(ctx, rig);
flashLock(ctx, rig, mask);
});
}
function showEyes(ctx, rig, mask) {
if (isOn(rig, mask)) onBox(ctx, rig, () => mask.face.eyes(ctx, rig));
else BODY.face.eyes(ctx, rig);
}
function guardLook(mask) {
return {
...BODY,
load: () => {
BODY.load();
mask.load();
},
wear: (ctx, rig) => wearBoth(ctx, rig, mask),
flash: (ctx, rig) => flashBoth(ctx, rig, mask),
face: { ...BODY.face, eyes: (ctx, rig) => showEyes(ctx, rig, mask) },
};
}
function drawBlow(pen, room) {
const shown = bossShown(pen, room);
const { stamp } = strikeAct({ room, calm: pen.calm });
if (!shown || !stamp) return;
const radius = BLOW.from + BLOW.grow * (1 - stamp);
pen.ctx.beginPath();
pen.ctx.ellipse(shown[0], shown[1] + BLOW.low, radius, radius * BLOW.flat, 0, 0, TURN);
line(pen.ctx, { colour: COLOURS.pale, width: BLOW.width, alpha: stamp });
}
function drawLock(pen, room) {
const shown = bossShown(pen, room);
if (!shown || pen.calm) return;
const done = (pen.bodies.foes.get(bossIn(room)).landed() - SNAP.delay - SNAP.seconds) / RING.seconds;
if (done < 0 || done >= 1) return;
pen.ctx.beginPath();
pen.ctx.arc(shown[0], shown[1] + BOX_HIGH, RING.from + RING.grow * done, 0, TURN);
line(pen.ctx, { colour: COLOURS.ink, width: RING.width, alpha: 1 - done });
}
function hearClick({ sound, calm }, event) {
if (event.type !== 'enter') return;
for (const click of CLICK) sound.noise({ ...click, delay: calm ? 0 : LOCKED });
}
const guardShow = () => ({
floor: (pen, { room }) => drawBlow(pen, room),
over: (pen, { room }) => drawLock(pen, room),
hear: hearClick,
});
Object.assign($out, { guardShow });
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
'src/twists/boss/moth.js': ($out, $need, $part, $here) => {
const { centerOf, holds } = $need('src/core/geometry.js');
const { callTo, keepOff } = $need('src/twists/flight.js');
const { HALVE, isLit, lampOf } = $need('src/twists/halve.js');
const { setFree } = $need('src/twists/pace.js');
const { beyondOf } = $need('src/twists/strike.js');
const { bossIn, bossOf, heroAt } = $need('src/twists/boss/boss.js');
const KEEPS_AWAY = 3;
const STARTS = [{ beside: 3.6, before: 0.8 }, { beside: 3, before: 0 }, { beside: 2.2, before: 0 }, { beside: 1.4, before: 0 }];
const RUSH = 1.6;
const unitOf = ([across, down]) => {
const far = Math.hypot(across, down) || 1;
return [across / far, down / far];
};
function startsOf(room, boss, lamp) {
const [across, down] = unitOf([lamp[0] - room.hero.x, lamp[1] - room.hero.y]);
const own = Math.sign((boss.x - lamp[0]) * -down + (boss.y - lamp[1]) * across) || -1;
return STARTS.flatMap(({ beside, before }) => [own, -own].map((side) => (
[lamp[0] - across * before - down * beside * side, lamp[1] - down * before + across * beside * side])));
}
function startAway(room) {
const boss = bossIn(room);
const lamp = boss && room.spec.dark ? lampOf(room) : null;
if (!lamp) return;
const place = startsOf(room, boss, lamp).find((point) => holds(room.shape, point));
if (!place) return;
const [dx, dy] = unitOf([place[0] - lamp[0], place[1] - lamp[1]]);
Object.assign(boss, { x: place[0], y: place[1], dx, dy });
}
function step(room, seconds) {
const boss = bossIn(room);
if (!boss) return;
const lamp = lampOf(room);
if (isLit(room)) {
callTo(room, boss, { point: lamp, seconds });
boss.pace *= RUSH;
return;
}
setFree(room, boss);
if (room.spec.dark) keepOff(boss, lamp, { far: KEEPS_AWAY, seconds });
}
function partsOf(room) {
const at = centerOf(room.shape);
const [across, down] = heroAt(room).map((place, axis) => place - at[axis]);
const way = Math.abs(across) > Math.abs(down) ? [Math.sign(across), 0] : [0, Math.sign(down) || 1];
return [{ shape: beyondOf(room, { at, into: way }), way }];
}
function state(room) {
startAway(room);
return {};
}
const MOTH = bossOf(HALVE, {
name: 'moth',
words: { title: 'THE MOTH', line: 'LIGHT THE LAMP. IT FLIES IN.' },
state,
isDriven: isLit,
step,
partsOf,
});
Object.assign($out, { KEEPS_AWAY, MOTH });
},
};
