import { drawFoeIcon } from '../cast/foe/index.js';
import { hold, mix, smooth } from '../cast/springs.js';
import { COLOURS, foeColour } from '../palette.js';
import { HEARTS, heartsOf } from './hud-hearts.js';
import { HUD_SECONDS } from './hud-motion.js';
import { line } from './pen.js';

const FOES = { gap: 22, alive: 25, gone: 18, goneAlpha: 0.22, clear: 4, wide: 20.7, air: 1.3 };
const POP = { grow: 1.35, top: 0.25, white: 0.45, end: 0.7 };
const DROP = { from: 22 };
const SPARKS = { count: 7, from: 10, to: 24, long: 6, width: 2, turn: 0.3, start: 0.2 };

export function foeRow({ edges }, layer, right) {
  const steps = layer.spec.foes.length - 1;
  const left = edges.left + HEARTS.left + (heartsOf(layer) - 1) * HEARTS.gap + HEARTS.size + FOES.clear;
  const end = right - FOES.clear;
  const gap = Math.min(FOES.gap, (end - left - FOES.alive) / Math.max(1, steps));
  const half = (steps * gap + FOES.alive) / 2;
  const middle = Math.min(Math.max(edges.middle, left + half), end - half);
  return { middle, gap, first: middle - (steps * gap) / 2, part: Math.min(1, (gap - FOES.air) / FOES.wide) };
}

function drawGone(ctx, at, { shown, part }) {
  drawFoeIcon(ctx, { at, size: FOES.gone * part, colour: COLOURS.dim, alpha: shown * FOES.goneAlpha });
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

function drawPopBody(ctx, at, { done, colour, part }) {
  const up = smooth(done / POP.top);
  const down = smooth((done - POP.white) / (POP.end - POP.white));
  const size = FOES.alive * part * mix(mix(1, POP.grow, up), FOES.gone / FOES.alive, down);
  const tint = done < POP.white ? COLOURS.ink : colour;
  drawFoeIcon(ctx, { at, size, colour: tint, alpha: 1 - down });
}

function drawPop(ctx, at, look) {
  const left = hold((look.done - POP.top) / (POP.end - POP.top), 0, 1);
  if (left) drawGone(ctx, at, { shown: left, part: look.part });
  if (look.done < POP.end) drawPopBody(ctx, at, look);
  if (look.done > SPARKS.start) drawSparks(ctx, at, look);
}

function drawDrop(ctx, [left, top], { done, colour, part }) {
  if (done <= 0) return;
  const come = smooth(done);
  drawFoeIcon(ctx, { at: [left, top - DROP.from * (1 - come)], size: FOES.alive * part * come, colour, alpha: come });
}

function drawIcon(ctx, at, { index, motion, part }) {
  const colour = foeColour(motion.layer.spec.foes[index].key);
  const age = motion.pops.get(index);
  if (age !== undefined) return drawPop(ctx, at, { done: age / HUD_SECONDS.pop, colour, part });
  const drop = motion.drops.get(index);
  if (drop !== undefined) return drawDrop(ctx, at, { done: drop / HUD_SECONDS.drop, colour, part });
  if (motion.alive.has(index)) return drawFoeIcon(ctx, { at, size: FOES.alive * part, colour });
  return drawGone(ctx, at, { shown: 1, part });
}

export function drawFoes({ ctx, edges }, motion, { row, top }) {
  for (let index = 0; index < motion.layer.spec.foes.length; index += 1) {
    drawIcon(ctx, [row.first + index * row.gap, edges.top + top], { index, motion, part: row.part });
  }
}
