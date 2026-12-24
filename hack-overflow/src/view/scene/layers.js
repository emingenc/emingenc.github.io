import { wordScale } from '../layout.js';
import { COLOURS, sectorColour } from '../palette.js';
import { layerShare } from './board-blend.js';
const MOST_PIXELS = 4000;
const DIM = { board: 0.62, layer: 0.86, world: 1 };
const SHADE = { top: 84, step: 8, steps: 5, alpha: 0.35 };
function shade({ stage, ctx }, alpha, boxes) {
stage.usePixels();
ctx.globalAlpha = alpha;
ctx.fillStyle = COLOURS.bg;
if (stage.world) ctx.globalCompositeOperation = 'destination-out';
for (const height of boxes) ctx.fillRect(0, 0, stage.size.width, height);
ctx.globalCompositeOperation = 'source-over';
ctx.globalAlpha = 1;
}
export function darken(pen, alpha) {
if (alpha > 0) shade(pen, alpha, [pen.stage.size.height]);
}
function shadeTop(pen, part) {
if (part <= 0) return;
const scale = wordScale(pen.stage.size);
const boxes = Array.from({ length: SHADE.steps }, (_, i) => pen.edges.top + (SHADE.top + i * SHADE.step) * scale);
shade(pen, SHADE.alpha * part, boxes);
}
function drawEffects({ stage, effects }) {
stage.ctx.save();
effects.draw(stage);
stage.ctx.restore();
}
function lookOf(pen, layer) {
const { state, time } = pen;
const { run, mode, board } = state;
const isLive = layer === run.layers.at(-1) && mode === 'room';
return {
colour: sectorColour(run.sector),
live: isLive,
behindHero: isLive ? () => drawEffects(pen) : null,
flying: mode === 'flight',
aim: state.aim,
lock: layer.last && !run.kernel && !board.solved.includes(run.id),
time,
};
}
function drawLayer(pen, layer) {
const { stage, ctx, state } = pen;
const next = state.run.layers[layer.index + 1];
const passed = next ? pen.passed(layer, next) : 0;
if (stage.useFrame(layer.frame) > MOST_PIXELS || (stage.world && passed >= 1)) return;
ctx.save();
if (layer.grow < 1 && !pen.calm) ctx.scale(layer.grow, layer.grow);
pen.view.draw(layer, lookOf(pen, layer));
ctx.restore();
if (passed) darken(pen, (stage.world ? DIM.world : DIM.layer) * passed);
}
export function drawStage({ stage, state: { run }, view }) {
if (!run) return;
const layer = run.layers.at(-1);
stage.useFrame(layer.frame);
view.stage(layer, { colour: sectorColour(run.sector) });
}
export function dimBoard(pen) {
const { run } = pen.state;
if (run) darken(pen, (pen.stage.world ? DIM.world : DIM.board) * pen.passed(null, run.layers[0]));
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
