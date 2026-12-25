export default {
'src/twists/zones/archive.js': ($out, $need, $part, $here) => {
const { KEEPER } = $need('src/twists/boss/keeper.js');
const { DRAWERS } = $need('src/twists/drawers.js');
const { KEEPER_LOOK, keeperView } = $need('src/twists/view/bosses/keeper.js');
const { DRAWERS_VIEW } = $need('src/twists/view/drawers.js');
const PLAY = {
twists: { drawers: DRAWERS, keeper: KEEPER },
views: { drawers: DRAWERS_VIEW, keeper: keeperView(KEEPER.words) },
looks: { keeper: KEEPER_LOOK },
};
Object.assign($out, { PLAY });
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
};
