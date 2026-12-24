import { smooth } from '../cast/springs.js';
export const BLEND = 0.2;
export function layerShare(flight) {
if (flight?.kind !== 'dive' && flight?.kind !== 'out') return 1;
if (flight.kind === 'out' && flight.from?.view === 'layer') return smooth(1 - flight.elapsed / flight.seconds);
const done = flight.kind === 'dive' ? flight.elapsed : flight.seconds - flight.elapsed;
return smooth(done / Math.min(BLEND, flight.seconds));
}
function emptied(sheet, { width, height }) {
if (sheet.canvas.width !== width || sheet.canvas.height !== height) Object.assign(sheet.canvas, { width, height });
sheet.ctx.setTransform(1, 0, 0, 1, 0, 0);
sheet.ctx.clearRect(0, 0, width, height);
}
function layOver(main, canvas, alpha) {
main.save();
main.setTransform(1, 0, 0, 1, 0, 0);
main.globalAlpha = alpha;
main.drawImage(canvas, 0, 0);
main.globalAlpha = 1;
main.restore();
}
function createSheet(win) {
const canvas = win.document.createElement('canvas');
return { canvas, ctx: canvas.getContext('2d') };
}
function drawAside(stage, sheet, draw) {
const main = stage.ctx;
emptied(sheet, main.canvas);
stage.ctx = sheet.ctx;
try {
draw(sheet.ctx);
} finally {
stage.ctx = main;
}
}
export function createGroup({ stage, win }) {
let sheet = null;
return (alpha, draw) => {
if (alpha <= 0) return;
if (alpha >= 1) {
draw(stage.ctx);
return;
}
sheet ??= createSheet(win);
drawAside(stage, sheet, draw);
layOver(stage.ctx, sheet.canvas, alpha);
};
}
