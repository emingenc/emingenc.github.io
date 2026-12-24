import { drawFoeIcon } from '../../view/cast/foe/index.js';
import { hold, mix } from '../../view/cast/springs.js';
import { COLOURS, foeColour } from '../../view/palette.js';
import { paint, traceLine, traceShape } from '../../view/room/trace.js';
import { drawersOf } from '../drawers.js';
import { boxAlong, createMemory, drawArrow, drawDashes, drawPlate, rimmed, swingIn } from './signs.js';
const BAR = { width: 0.24 };
const FRONT = { long: 1.9, deep: 0.92, out: 0.5, side: 0.22, lift: 0.07, edge: 0.12, face: 0.9, jump: 1.16 };
const TINT = 0.24;
const BEAT = { every: 1.4, move: 0.2, grow: 0.14, long: 0.45, white: 0.3 };
const QUIET = 0.4;
const TRAY = { deep: 0.85, edge: 0.1, wait: 0.08, slide: 0.2, back: 0.1 };
const LEAD = { width: 0.08, alpha: 0.5 };
const ARROW = { width: 0.1, alpha: 0.85, clear: 0.8 };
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
export const drawerBeat = (pen, room) => beatOf(pen, memoryOf(room), true);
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
alpha: isAimed ? 1 : alphaOf(drawer, role), flow: pen.calm ? 0 : memory.clock,
};
}
function drawTray(ctx, { drawer, colour, open }) {
const deep = TRAY.deep * swingIn(open);
const middle = shifted(drawer.middle, drawer.normal, deep / 2);
drawPlate(ctx, boxAlong(middle, alongOf(drawer), { long: FRONT.long, deep }), { face: COLOURS.bg, edge: colour, width: TRAY.edge });
}
function drawLeads(ctx, room, { drawer, colour, open, flow }) {
const lip = shifted(drawer.middle, drawer.normal, TRAY.deep * hold(open, 0, 1));
for (const foe of comingOf(room, drawer)) {
drawDashes(ctx, { from: [foe.x, foe.y], to: lip }, { ...LEAD, colour, flow });
}
}
function drawFront(ctx, look) {
const { drawer, colour, edge, out, grow, alpha } = look;
const middle = shifted(drawer.middle, drawer.normal, -out);
const corners = boxAlong(middle, alongOf(drawer), { long: FRONT.long * grow, deep: FRONT.deep * grow });
drawPlate(ctx, corners, { face: COLOURS.wall, edge, width: FRONT.edge, alpha });
traceShape(ctx, corners);
paint(ctx, colour, drawer.left ? TINT * alpha : 0);
}
function drawFace(ctx, { drawer, colour, out, grow, alpha }) {
const at = shifted(drawer.middle, drawer.normal, -out - FRONT.lift * grow);
drawFoeIcon(ctx, { at, size: FRONT.face * grow, colour, sector: 0, alpha: drawer.left ? alpha : DIM_FACE });
}
function drawBar(ctx, { drawer, edge, alpha }) {
traceLine(ctx, drawer.from, drawer.to);
rimmed(ctx, { colour: edge, width: BAR.width, alpha });
}
function drawDrawer(ctx, scene, look) {
if (look.open > 0) {
drawTray(ctx, look);
drawLeads(ctx, scene.room, look);
}
drawFront(ctx, look);
drawBar(ctx, look);
drawFace(ctx, look);
}
export function drawFrontSign(ctx, { at, key, ...more }) {
const colour = foeColour(key);
const look = { drawer: { middle: at, normal: [0, 1], left: 1 }, colour, edge: colour, out: 0, grow: 1, alpha: 1, ...more };
drawFront(ctx, look);
drawFace(ctx, look);
}
function floor(pen, scene, wantedOf) {
const drawers = drawersOf(scene.room);
const state = { wanted: wantedOf(scene.room), isUsed: drawers.some((drawer) => drawer.called) };
for (const drawer of drawers) drawDrawer(pen.ctx, scene, lookOf(pen, scene, { drawer, role: roleOf(drawer, state) }));
}
function aim(pen, scene) {
const drawer = drawersOf(scene.room).find(({ key }) => key === scene.preview.mark?.call);
if (!drawer) return;
const flow = pen.calm ? 0 : memoryOf(scene.room).clock;
const look = { ...ARROW, colour: foeColour(drawer.key), flow };
for (const foe of scene.room.foes.filter(({ key }) => key === drawer.key)) {
const far = Math.hypot(drawer.mouth[0] - foe.x, drawer.mouth[1] - foe.y);
if (far <= ARROW.clear) continue;
const from = [mix(foe.x, drawer.mouth[0], ARROW.clear / far), mix(foe.y, drawer.mouth[1], ARROW.clear / far)];
drawArrow(pen.ctx, { from, to: drawer.mouth }, look);
}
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
export const drawersView = (wantedOf = nobody) => ({ floor: (pen, scene) => floor(pen, scene, wantedOf), aim, step, hear });
export const DRAWERS_VIEW = drawersView();
