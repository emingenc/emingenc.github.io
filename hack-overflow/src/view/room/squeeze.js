import { edgesOf } from '../../core/geometry.js';
import { foeIsOpen } from '../../core/room.js';
import { mix, smooth } from '../cast/springs.js';
import { COLOURS, foeColour } from '../palette.js';
import { bubbleOf, reachOf, traceBubble } from './bubble.js';
import { RING_RADIUS } from './gauge.js';
import { fill, stroke, traceShape } from './trace.js';

const LIGHT = { seconds: 0.36, steps: 6, dim: 0.3, thin: 0.05, wide: 0.13 };
const GLOW = { seconds: 0.2, width: 0.2, alpha: 0.7 };
const BLINK = { seconds: 0.5, alpha: 0.42 };
const LIFE = Math.max(LIGHT.seconds + GLOW.seconds, BLINK.seconds);

function addPoint(ctx, bubble, { left, top, done }) {
  const [middle, high] = bubble.at;
  const far = Math.hypot(left - middle, top - high) || 1;
  const way = [(left - middle) / far, (top - high) / far];
  const reach = mix(far, reachOf(bubble, way), done);
  ctx.lineTo(middle + way[0] * reach, high + way[1] * reach);
}

function traceLight(ctx, { shape, foe }, done) {
  const bubble = bubbleOf(foe, RING_RADIUS);
  ctx.beginPath();
  for (const [from, to] of edgesOf(shape)) {
    for (let i = 0; i < LIGHT.steps; i++) {
      const part = i / LIGHT.steps;
      addPoint(ctx, bubble, { left: mix(from[0], to[0], part), top: mix(from[1], to[1], part), done });
    }
  }
  ctx.closePath();
}

function drawLight(ctx, way, age) {
  const done = smooth(age / LIGHT.seconds);
  ctx.globalAlpha = mix(LIGHT.dim, 1, done);
  traceLight(ctx, way, done);
  stroke(ctx, foeColour(way.foe.key), mix(LIGHT.thin, LIGHT.wide, done));
}

function drawGlow(ctx, foe, age) {
  ctx.globalAlpha = GLOW.alpha * (1 - age / GLOW.seconds);
  traceBubble(ctx, bubbleOf(foe, RING_RADIUS));
  stroke(ctx, COLOURS.ink, GLOW.width);
}

function drawBlink(ctx, shape, age) {
  const left = 1 - age / BLINK.seconds;
  if (left <= 0) return;
  traceShape(ctx, shape);
  fill(ctx, COLOURS.dim, BLINK.alpha * left);
}

function drawRun(ctx, room, { pocket, age, between }) {
  if (!room.pockets.includes(pocket)) return;
  if (between) drawBlink(ctx, pocket.shape, age);
  for (const foe of room.foes) {
    if (foe.pocket !== pocket || !foeIsOpen(room, foe)) continue;
    if (age < LIGHT.seconds) drawLight(ctx, { shape: pocket.shape, foe }, age);
    else if (age < LIGHT.seconds + GLOW.seconds) drawGlow(ctx, foe, age - LIGHT.seconds);
  }
}

export function createSqueeze(calm) {
  const byRoom = new WeakMap();
  const runsOf = (room) => byRoom.get(room) ?? [];
  return {
    hear(room, { parts, smaller }) {
      if (calm) return;
      const between = !parts.length && smaller.length > 1;
      byRoom.set(room, [...runsOf(room), ...smaller.map((pocket) => ({ pocket, between, age: 0 }))]);
    },
    step(room, seconds) {
      const runs = runsOf(room);
      for (const run of runs) run.age += seconds;
      if (runs.some((run) => run.age >= LIFE)) byRoom.set(room, runs.filter((run) => run.age < LIFE));
    },
    draw(ctx, room) {
      for (const run of runsOf(room)) drawRun(ctx, room, run);
      ctx.globalAlpha = 1;
    },
  };
}
