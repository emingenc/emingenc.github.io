import { smooth } from '../cast/springs.js';
import { COLOURS } from '../palette.js';

export const BLEND = 0.2;

export function layerShare(flight) {
  if (flight?.kind !== 'dive' && flight?.kind !== 'out') return 1;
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

function paintOld({ canvas, ctx }, stage, { from }) {
  if (from.view === 'spot') {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.drawImage(stage.ctx.canvas, 0, 0);
  }
}

export function createStill({ stage, win }) {
  let sheet = null;
  let held = null;
  return {
    keep(flight) {
      if (!flight || flight === held) return;
      held = flight;
      sheet ??= createSheet(win);
      emptied(sheet, stage.ctx.canvas);
      paintOld(sheet, stage, flight);
    },
    lay(flight) {
      if (flight) layOver(stage.ctx, sheet.canvas, 1 - smooth(flight.elapsed / flight.seconds));
    },
  };
}
