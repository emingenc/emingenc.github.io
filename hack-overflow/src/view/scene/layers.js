import { COLOURS, sectorColour } from '../palette.js';
import { layerShare } from './board-blend.js';

const MOST_PIXELS = 4000;
const DIM = { board: 0.62, layer: 0.86 };

function darken({ stage, ctx }, alpha) {
  if (alpha <= 0) return;
  stage.usePixels();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = COLOURS.bg;
  ctx.fillRect(0, 0, stage.size.width, stage.size.height);
  ctx.globalAlpha = 1;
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
  if (layer.grow < 1 && !pen.calm) ctx.scale(layer.grow, layer.grow);
  pen.view.draw(layer, lookOf(pen, layer));
  ctx.restore();
  const next = state.run.layers[layer.index + 1];
  if (next) darken(pen, DIM.layer * pen.passed(layer, next));
}

export function dimBoard(pen) {
  const { run } = pen.state;
  if (run) darken(pen, DIM.board * pen.passed(null, run.layers[0]));
}

export function drawLayers(pen) {
  const { run, flight } = pen.state;
  if (!run) return;
  pen.group(layerShare(flight), (ctx) => {
    for (const layer of run.layers) drawLayer({ ...pen, ctx }, layer);
  });
}
