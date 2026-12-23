import { KERNEL, ROOMS } from '../../core/levels.js';
import { drawChip } from '../cast/chip.js';
import { hold, smooth } from '../cast/springs.js';
import { COLOURS, sectorColour } from '../palette.js';
import { bornOf } from './board-pieces.js';
import { TURN, circle, paint } from './pen.js';

const LAMPS = { ring: 1.42, lit: 0.1, dark: 0.06, halo: 0.2, haloAlpha: 0.25, grow: 0.3, top: -Math.PI / 2 };
const CHIP_SCALE = 0.98;
const OPENING = { wait: 0.12, seconds: 0.25 };

const PLACES = ROOMS.map((_, place) => {
  const angle = LAMPS.top + (place / ROOMS.length) * TURN;
  return [KERNEL.x + Math.cos(angle) * LAMPS.ring, KERNEL.y + Math.sin(angle) * LAMPS.ring];
});

function drawLamp({ ctx }, place, { colour, fresh }) {
  const at = PLACES[place];
  if (colour) {
    circle(ctx, at, LAMPS.halo + (fresh?.place === place ? LAMPS.grow * (1 - fresh.done) : 0));
    paint(ctx, colour, LAMPS.haloAlpha);
  }
  circle(ctx, at, colour ? LAMPS.lit : LAMPS.dark);
  paint(ctx, colour ?? COLOURS.edge);
}

export function createChipLight(calm) {
  let since = null;
  const look = (complete) => {
    since ??= complete ? Infinity : 0;
    if (!complete) since = 0;
  };
  return {
    step(seconds, complete) {
      look(complete);
      if (complete) since += seconds;
    },
    of(complete) {
      look(complete);
      if (!complete) return 0;
      return calm ? 1 : smooth(hold((since - OPENING.wait) / OPENING.seconds, 0, 1));
    },
  };
}

export function drawKernel(pen, light) {
  const lit = ROOMS.map((room) => (pen.solved.includes(room.id) ? sectorColour(room.sector) : null));
  const place = ROOMS.findIndex((room) => room.id === pen.fresh?.id);
  const fresh = place < 0 ? null : { place, done: pen.fresh.done };
  lit.forEach((colour, lamp) => drawLamp(pen, lamp, { colour, fresh }));
  const open = bornOf(pen, KERNEL) > 0 ? light : 0;
  drawChip(pen.ctx, { at: [KERNEL.x, KERNEL.y], scale: CHIP_SCALE, lit, open, time: pen.time, fresh });
}
