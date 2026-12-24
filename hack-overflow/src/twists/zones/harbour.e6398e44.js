export default {
'src/twists/zones/harbour.js': ($out, $need, $part, $here) => {
const { TOWER } = $need('src/twists/boss/tower.js');
const { CRANE } = $need('src/twists/crane.js');
const { TOWER_LOOK, towerView } = $need('src/twists/view/bosses/tower.js');
const { CRANE_VIEW } = $need('src/twists/view/crane.js');
const PLAY = {
twists: { crane: CRANE, tower: TOWER },
views: { crane: CRANE_VIEW, tower: towerView(TOWER.words) },
looks: { tower: TOWER_LOOK },
};
Object.assign($out, { PLAY });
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
};
