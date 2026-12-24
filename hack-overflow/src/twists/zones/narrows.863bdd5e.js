export default {
'src/twists/zones/narrows.js': ($out, $need, $part, $here) => {
const { JAWS } = $need('src/twists/boss/jaws.js');
const { GATES } = $need('src/twists/gates.js');
const { JAWS_LOOK, jawsView } = $need('src/twists/view/bosses/jaws.js');
const { GATES_VIEW } = $need('src/twists/view/gates.js');
const PLAY = {
twists: { gates: GATES, jaws: JAWS },
views: { gates: GATES_VIEW, jaws: jawsView(JAWS.words) },
looks: { jaws: JAWS_LOOK },
};
Object.assign($out, { PLAY });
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
'src/twists/sides.js': ($out, $need, $part, $here) => {
Object.assign($out, { sidesOf });
function sidesOf({ shape }) {
const across = shape.map(([left]) => left);
return [Math.min(...across), Math.max(...across)];
}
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
};
