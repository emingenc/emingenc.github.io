import { COLOURS, sectorColour } from '../palette.js';
import { outline, paint } from './pen.js';

const MOST_PIXELS = 4000;
const DIM = 0.62;

function dimOf(flight, isLeft) {
  if (!flight) return DIM;
  const done = Math.min(1, flight.elapsed / flight.seconds);
  if (flight.kind === 'out') return DIM * (1 - done);
  return isLeft ? DIM * done : DIM;
}

function layerDim({ flight, run }, layer) {
  const live = run.layers.at(-1);
  if (layer === live) return 0;
  return dimOf(flight, flight?.kind === 'deeper' && layer.index === live.index - 1);
}

function lookOf({ state, time }, layer) {
  const { run, mode, board } = state;
  const isLive = layer === run.layers.at(-1);
  return {
    colour: sectorColour(run.sector),
    live: isLive && mode === 'room',
    flying: mode === 'flight',
    aim: state.aim,
    lock: layer.last && !run.kernel && !board.solved.includes(run.id),
    time,
  };
}

function drawLayer(pen, layer) {
  const { stage, ctx, state } = pen;
  if (stage.useFrame(layer.frame) > MOST_PIXELS) return;
  ctx.save();
  if (layer.grow < 1) ctx.scale(layer.grow, layer.grow);
  pen.view.draw(layer, lookOf(pen, layer));
  ctx.restore();
  const dim = layerDim(state, layer);
  if (dim <= 0) return;
  outline(ctx, layer.room.shape);
  paint(ctx, COLOURS.bg, dim);
}

export function dimBoard({ stage, ctx, state }) {
  if (!state.run) return;
  stage.usePixels();
  ctx.globalAlpha = dimOf(state.flight, state.flight?.kind === 'dive');
  ctx.fillStyle = COLOURS.bg;
  ctx.fillRect(0, 0, stage.size.width, stage.size.height);
  ctx.globalAlpha = 1;
}

export function drawLayers(pen) {
  for (const layer of pen.state.run?.layers ?? []) drawLayer(pen, layer);
}
