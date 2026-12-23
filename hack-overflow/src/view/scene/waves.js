import { KERNEL, ROOMS } from '../../core/levels.js';
import { sectorColour } from '../palette.js';
import { outline, paint } from './pen.js';

const PIECES = [...ROOMS, KERNEL];
const FAR = 7.5;
const SECTOR = { seconds: 1.6, from: 1.2, to: -0.3, width: 0.34, alpha: 0.45, calmAlpha: 0.25 };
const ENDING = { rate: 5, spread: 6, alpha: 0.42 };

function glow({ ctx, stage }, room, { colour, alpha }) {
  if (alpha <= 0) return;
  stage.useFrame({ x: room.x, y: room.y, k: room.k });
  ctx.globalCompositeOperation = 'lighter';
  outline(ctx, room.shape);
  paint(ctx, colour, alpha);
  ctx.globalCompositeOperation = 'source-over';
}

const farness = (room) => Math.hypot(room.x, room.y) / FAR;

function sectorGlow({ calm }, room, done) {
  if (calm) return Math.sin(done * Math.PI) * SECTOR.calmAlpha;
  const front = SECTOR.from + (SECTOR.to - SECTOR.from) * done;
  return Math.max(0, 1 - Math.abs(farness(room) - front) / SECTOR.width) * SECTOR.alpha;
}

function drawSectorWave(pen, { sector, elapsed }) {
  const done = Math.min(1, elapsed / SECTOR.seconds);
  const colour = sectorColour(sector);
  for (const room of PIECES) {
    if (room.sector === sector || room.kernel) glow(pen, room, { colour, alpha: sectorGlow(pen, room, done) });
  }
}

function drawEndingWaves(pen, elapsed) {
  for (const room of PIECES) {
    const swing = Math.sin(elapsed * ENDING.rate - farness(room) * ENDING.spread);
    glow(pen, room, { colour: sectorColour(room.sector), alpha: Math.max(0, swing) ** 2 * ENDING.alpha });
  }
}

export function drawWaves(pen) {
  const { board, ending } = pen.state;
  if (board.wave) drawSectorWave(pen, board.wave);
  if (ending && !ending.card) drawEndingWaves(pen, ending.elapsed);
}
