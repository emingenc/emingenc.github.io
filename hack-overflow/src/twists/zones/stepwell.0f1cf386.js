export default {
'src/twists/zones/stepwell.js': ($out, $need, $part, $here) => {
const { MOTH } = $need('src/twists/boss/moth.js');
const { HALVE } = $need('src/twists/halve.js');
const { MOTH_LOOK, mothView } = $need('src/twists/view/bosses/moth.js');
const { HALVE_VIEW } = $need('src/twists/view/halve.js');
const PLAY = {
twists: { halve: HALVE, moth: MOTH },
views: { halve: HALVE_VIEW, moth: mothView(MOTH.words) },
looks: { moth: MOTH_LOOK },
};
Object.assign($out, { PLAY });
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
