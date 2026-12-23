import { seeded } from '../../../core/random.js';
import { createSpring, follow, mix } from '../springs.js';
import { along, unitOf, wayTo } from '../ways.js';

const BREATH = { size: 0.052, rate: 2.2, drift: 0.55, slow: 0.53 };
const SEEDS = { hero: 5, twin: 11 };
const BLINK = { least: 2.05, most: 3.85, shut: 0.13 };
const SHIFT = { least: 3.1, most: 4.8 };
const WEIGHT = { rate: 4 };
const DRAG = { rate: 4.5, damping: 0.5, gain: 2, sway: 0.05 };
const GAZE = { across: 0.035, up: 0.04, rate: 14 };

const between = (random, { least, most }) => mix(least, most, random());

export function createIdle(who) {
  const random = seeded(SEEDS[who]);
  return {
    random, blinkIn: between(random, BLINK), shut: 0, side: 1, shiftIn: between(random, SHIFT),
    weight: createSpring(), drag: createSpring(), gaze: [createSpring(), createSpring()],
  };
}

export function breathOf({ calm, time }) {
  if (calm) return 0;
  return BREATH.size * Math.sin(time * BREATH.rate + BREATH.drift * Math.sin(time * BREATH.slow));
}

function countBlink(idle, seconds) {
  idle.shut = Math.max(0, idle.shut - seconds);
  idle.blinkIn -= seconds;
  if (idle.blinkIn > 0) return;
  idle.shut = BLINK.shut;
  idle.blinkIn += between(idle.random, BLINK);
}

function countShift(idle, seconds) {
  idle.shiftIn -= seconds;
  if (idle.shiftIn > 0) return;
  idle.side = -idle.side;
  idle.shiftIn += between(idle.random, SHIFT);
}

function sightOf({ room, stand, points }) {
  const seen = room.foes.filter((foe) => !room.spec.dark || foe.seen > 0);
  const ways = seen.map(({ x, y }) => wayTo(points.head, [x, y]));
  const [nearest] = ways.sort((one, other) => Math.hypot(...one) - Math.hypot(...other));
  if (!nearest) return [0, 0];
  const way = unitOf(nearest);
  return [along(way, stand.way) * GAZE.across, along(way, stand.up) * GAZE.up];
}

export function stepIdle(body, seconds) {
  const { idle, calm, mode } = body;
  countBlink(idle, seconds);
  countShift(idle, seconds);
  if (calm) Object.assign(idle.weight, { value: 0, speed: 0 });
  else follow(idle.weight, mode === 'stand' ? idle.side : 0, { rate: WEIGHT.rate, seconds });
  follow(idle.drag, breathOf(body), { ...DRAG, seconds });
  sightOf(body).forEach((goal, i) => follow(idle.gaze[i], goal, { rate: GAZE.rate, seconds }));
}

export function droopOf(body) {
  const { drag, weight } = body.idle;
  if (body.calm) return [0, 0];
  return [-weight.speed * DRAG.sway, (drag.value - breathOf(body)) * DRAG.gain];
}
