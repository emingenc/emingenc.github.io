import { wordScale } from '../layout.js';
import { COLOURS, sectorColour } from '../palette.js';
import { layerShare } from './board-blend.js';
const MOST_PIXELS = 4000;
const DIM = { board: 0.62, layer: 0.86 };
const SHADE = { top: 84, step: 8, steps: 5, alpha: 0.35 };
function darken({ stage, ctx }, alpha) {
if (alpha <= 0) return;
stage.usePixels();
ctx.globalAlpha = alpha;
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(0, 0, stage.size.width, stage.size.height);
ctx.globalAlpha = 1;
}
function shadeTop({ stage, ctx, edges }, part) {
if (part <= 0) return;
const scale = wordScale(stage.size);
stage.usePixels();
ctx.globalAlpha = SHADE.alpha * part;
ctx.fillStyle = COLOURS.bg;
for (let i = 0; i < SHADE.steps; i += 1) {
ctx.fillRect(0, 0, stage.size.width, edges.top + (SHADE.top + i * SHADE.step) * scale);
}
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
const lent = { ...pen, ctx };
const live = run.layers.at(-1);
const outer = run.layers[run.layers.length - 2];
for (const layer of run.layers) {
if (layer === live && outer) shadeTop(lent, pen.passed(outer, live));
drawLayer(lent, layer);
}
});
}
