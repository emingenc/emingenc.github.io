import { COLOURS } from '../../palette.js';
import { stroke } from '../../room/trace.js';
import { traceBones } from '../ink.js';

const STRETCHES = [{ reach: 1.05, width: 0.12 }, { reach: 0.84, width: 0.17 }, { reach: 0.6, width: 0.21 }];
const HEAT = { longer: 0.5, wider: 0.5 };
const LEAST_LIGHT = 0.04;
const CRACK = { reach: 0.55, open: 0.22, shut: 0.74, width: 0.24, edge: 0.05 };

export function drawDanger(ctx, wall, { place, heat, pale }) {
  const lit = 1 - pale;
  if (lit < LEAST_LIGHT) return;
  Object.assign(ctx, { globalAlpha: 1, lineCap: 'butt', lineJoin: 'round' });
  for (const { reach, width } of STRETCHES) {
    traceBones(ctx, wall.stretch(place, reach * lit * (1 + HEAT.longer * heat)));
    stroke(ctx, COLOURS.red, width * (1 + HEAT.wider * heat));
  }
}

function openOf(done) {
  if (done < CRACK.open) return done / CRACK.open;
  return done > CRACK.shut ? Math.max(0, 1 - (done - CRACK.shut) / (1 - CRACK.shut)) : 1;
}

export function drawCrack(ctx, wall, { place, done }) {
  const reach = CRACK.reach * openOf(done);
  if (reach <= 0) return;
  ctx.lineCap = 'butt';
  traceBones(ctx, wall.stretch(place, reach + CRACK.edge));
  stroke(ctx, COLOURS.red, CRACK.width);
  traceBones(ctx, wall.stretch(place, reach));
  stroke(ctx, COLOURS.bg, CRACK.width);
}
