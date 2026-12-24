import { roomById } from '../../core/levels.js';
import { drawFoeIcon } from '../cast/foe/index.js';
import { hold, mix, smooth } from '../cast/springs.js';
import { COLOURS, foeColour } from '../palette.js';
import { HEARTS, heartsOf } from './hud-hearts.js';
import { HUD_SECONDS } from './hud-motion.js';
import { line } from './pen.js';
const FOES = { gap: 22, alive: 25, gone: 18, goneAlpha: 0.22, clear: 14, wide: 20.7, air: 1.3 };
const BOSS = { size: 1.25, aside: 3 };
const BOSS_GROUND = BOSS.aside + (FOES.alive * (BOSS.size - 1)) / 2;
const WAIT = { hollow: 0.68, shut: { open: 0, aside: 0 } };
const POP = { grow: 1.35, top: 0.25, white: 0.45, end: 0.7 };
const SPARKS = { count: 7, from: 10, to: 24, long: 6, width: 2, turn: 0.3, start: 0.2 };
export function foeRow({ edges }, layer, right) {
const { foes } = layer.spec;
const steps = foes.length - 1;
const hearts = edges.left + HEARTS.left + (heartsOf(layer) - 1) * HEARTS.gap + HEARTS.size;
const left = hearts + FOES.clear + (foes[0]?.boss ? BOSS_GROUND : 0);
const end = right - FOES.clear;
const gap = Math.min(FOES.gap, (end - left - FOES.alive) / Math.max(1, steps));
const half = (steps * gap + FOES.alive) / 2;
const middle = Math.min(Math.max(edges.middle, left + half), end - half);
return { middle, gap, first: middle - (steps * gap) / 2, part: Math.min(1, (gap - FOES.air) / FOES.wide) };
}
function drawGone(ctx, at, { shown, part, kind }) {
drawFoeIcon(ctx, { at, ...kind, size: FOES.gone * part, colour: COLOURS.dim, alpha: shown * FOES.goneAlpha });
}
function drawSparks(ctx, [left, top], { done, colour }) {
const out = smooth((done - SPARKS.start) / (1 - SPARKS.start));
const radius = mix(SPARKS.from, SPARKS.to, out);
ctx.beginPath();
for (let i = 0; i < SPARKS.count; i += 1) {
const angle = SPARKS.turn + (i / SPARKS.count) * Math.PI * 2;
const [across, down] = [Math.cos(angle), Math.sin(angle)];
ctx.moveTo(left + across * radius, top + down * radius);
ctx.lineTo(left + across * (radius + SPARKS.long * (1 - out)), top + down * (radius + SPARKS.long * (1 - out)));
}
line(ctx, { colour, width: SPARKS.width, alpha: 1 - out * out });
}
function drawPopBody(ctx, at, { done, colour, part, kind }) {
const up = smooth(done / POP.top);
const down = smooth((done - POP.white) / (POP.end - POP.white));
const size = FOES.alive * part * mix(mix(1, POP.grow, up), FOES.gone / FOES.alive, down);
const tint = done < POP.white ? COLOURS.ink : colour;
drawFoeIcon(ctx, { at, ...kind, size, colour: tint, alpha: 1 - down });
}
function drawPop(ctx, at, look) {
const left = hold((look.done - POP.top) / (POP.end - POP.top), 0, 1);
if (left) drawGone(ctx, at, { ...look, shown: left });
if (look.done < POP.end) drawPopBody(ctx, at, look);
if (look.done > SPARKS.start) drawSparks(ctx, at, look);
}
function drawWaiting(ctx, at, { colour, part, kind }) {
const size = FOES.alive * part;
drawFoeIcon(ctx, { at, ...kind, size, colour });
drawFoeIcon(ctx, { at, ...kind, size: size * WAIT.hollow, colour: COLOURS.bg, eyes: WAIT.shut });
}
function drawCome(ctx, at, { done, colour, part, kind }) {
const size = FOES.alive * part * mix(1, POP.grow, Math.sin(done * Math.PI));
drawFoeIcon(ctx, { at, ...kind, size, colour: done < POP.top ? COLOURS.ink : colour });
}
function lookOf({ foes, id }, index, rowPart) {
const { key, boss } = foes[index];
const kind = { sector: roomById(id)?.sector, crown: boss };
return { colour: foeColour(key), part: boss ? rowPart * BOSS.size : rowPart, kind };
}
function drawIcon(ctx, at, { index, motion, part: rowPart }) {
const look = lookOf(motion.layer.spec, index, rowPart);
const age = motion.pops.get(index);
if (age !== undefined) return drawPop(ctx, at, { ...look, done: age / HUD_SECONDS.pop });
const come = motion.comes.get(index);
if (come !== undefined) return drawCome(ctx, at, { ...look, done: come / HUD_SECONDS.pop });
if (motion.waiting.has(index)) return drawWaiting(ctx, at, look);
if (motion.alive.has(index)) return drawFoeIcon(ctx, { at, ...look.kind, size: FOES.alive * look.part, colour: look.colour });
return drawGone(ctx, at, { ...look, shown: 1 });
}
export function drawFoes({ ctx, edges }, motion, { row, top }) {
motion.layer.spec.foes.forEach(({ boss }, index) => {
const left = row.first + index * row.gap - (boss ? BOSS.aside : 0);
drawIcon(ctx, [left, edges.top + top], { index, motion, part: row.part });
});
}
