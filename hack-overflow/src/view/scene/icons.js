import { COLOURS, sectorColour } from '../palette.js';
import { circle, clamp, paint } from './pen.js';

const FADE = { from: 1.3, gone: 2.6 };
const GHOST = { size: 26, halo: 13, haloAlpha: 0.3, bob: 2.5, rate: 3 };
const LOCK = { size: 12, lift: 1, swing: 0.06, rate: 4 };
const DOT = { radius: 4, alpha: 0.5 };

function drawGhost(pen, { room, pixel, alpha }) {
  const { ctx, time, calm } = pen;
  const top = calm ? 0 : Math.sin(time * GHOST.rate + room.index) * GHOST.bob * pixel;
  circle(ctx, [0, top], GHOST.halo * pixel);
  paint(ctx, COLOURS.red, alpha * GHOST.haloAlpha);
  pen.sprites.draw(ctx, 'null', { x: 0, y: top, size: GHOST.size * pixel, alpha, tint: COLOURS.red });
}

function drawLock(pen, { room, pixel, alpha }) {
  const { ctx, time } = pen;
  const size = LOCK.size * pixel * (1 + LOCK.swing * Math.sin(time * LOCK.rate + room.index));
  ctx.globalAlpha = alpha;
  pen.view.padlock([0, -LOCK.lift * pixel], { size, colour: sectorColour(room.sector) });
  ctx.globalAlpha = 1;
}

function drawDot({ ctx }, { pixel, alpha }) {
  circle(ctx, [0, 0], DOT.radius * pixel);
  paint(ctx, COLOURS.edge, alpha * DOT.alpha);
}

const ICONS = { ghost: drawGhost, padlock: drawLock, dot: drawDot };

export function drawIcon(pen, room, kind) {
  const alpha = clamp((FADE.gone - pen.zoom) / (FADE.gone - FADE.from));
  if (alpha <= 0) return;
  const pixel = 1 / (pen.stage.camera.s * room.k);
  ICONS[kind](pen, { room, pixel, alpha });
}
