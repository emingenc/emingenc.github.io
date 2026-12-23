import { COLOURS } from '../palette.js';
import { TURN, addLine, line, paint, traceShape } from '../room/trace.js';
import { hold } from './springs.js';

const NIGHT = '#05070d';
const BODY = { half: 0.62, cut: 0.13, rim: 0.055, casing: 0.14 };
const DIE = { half: 0.37, cut: 0.07, rim: 0.03 };
const CORE = { half: 0.17, cut: 0.07, beat: 0.28, halo: 1.5, haloAlpha: 0.22, light: 0.5, pop: 0.22 };
const PINS = { side: 6, pitch: 0.165, reach: 0.87, width: 0.072, fresh: 0.11 };
const WIRE = { from: 0.93, to: 1.22, width: 0.025, alpha: 0.35 };
const TRACE = { start: 0.17, bend: 0.27, end: 0.37, aside: 0.12, width: 0.032, rest: 0.25 };
const STATUS = { x: -0.49, y: -0.49, radius: 0.05, period: 2.4, on: 0.7, dark: 0.25 };
const HEART = { period: 1.15, second: 0.22, weaker: 0.6, width: 0.14 };
const RUN = { rate: 0.55, tail: 5 };

const SQUARE = { sides: 4 };
const SIDES = Array.from({ length: SQUARE.sides }, (_, side) => side);
const COUNT = PINS.side * SIDES.length;

function pinAt(place) {
  const slot = (place + PINS.side / 2) % COUNT;
  const side = Math.floor(slot / PINS.side);
  const along = ((slot % PINS.side) - (PINS.side - 1) / 2) * PINS.pitch;
  const turn = (side * TURN) / SIDES.length;
  const out = [Math.sin(turn), -Math.cos(turn)];
  const point = (far) => [out[0] * far - out[1] * along, out[1] * far + out[0] * along];
  return { root: point(BODY.half), tip: point(PINS.reach), from: point(WIRE.from), to: point(WIRE.to) };
}

const PIN_PLACES = Array.from({ length: COUNT }, (_, place) => pinAt(place));

function cutSquare(half, cut) {
  const inner = half - cut;
  return [
    [-inner, -half], [inner, -half], [half, -inner], [half, inner],
    [inner, half], [-inner, half], [-half, inner], [-half, -inner],
  ];
}

const SHAPE = { body: cutSquare(BODY.half, BODY.cut), die: cutSquare(DIE.half, DIE.cut) };

function drawDarkPins(ctx, { lit, open }) {
  ctx.beginPath();
  PIN_PLACES.forEach(({ root, tip }, place) => {
    if (!lit[place]) addLine(ctx, root, tip);
  });
  line(ctx, { colour: open > 0 ? COLOURS.dim : COLOURS.edge, width: PINS.width });
}

function runAt(place, time) {
  const head = (time * RUN.rate * COUNT) % COUNT;
  return hold(1 - ((head - place + COUNT) % COUNT) / RUN.tail, 0, 1);
}

function drawLitPin(ctx, place, { lit, open, time, fresh }) {
  const { root, tip, from, to } = PIN_PLACES[place];
  const isFresh = fresh?.place === place;
  const width = PINS.width + (isFresh ? PINS.fresh * (1 - fresh.done) : 0);
  ctx.beginPath();
  addLine(ctx, root, tip);
  line(ctx, { colour: lit[place], width });
  const run = open && time ? runAt(place, time) : 0;
  if (run > 0) line(ctx, { colour: COLOURS.ink, width, alpha: run * open });
  ctx.beginPath();
  addLine(ctx, from, to);
  line(ctx, { colour: lit[place], width: WIRE.width, alpha: WIRE.alpha });
}

function drawPins(ctx, look) {
  drawDarkPins(ctx, look);
  look.lit.forEach((colour, place) => {
    if (colour) drawLitPin(ctx, place, look);
  });
}

function drawBody(ctx, { open }) {
  traceShape(ctx, SHAPE.body);
  line(ctx, { colour: COLOURS.bg, width: BODY.casing });
  paint(ctx, NIGHT);
  line(ctx, { colour: COLOURS.dim, width: BODY.rim });
  if (open > 0) line(ctx, { colour: COLOURS.ink, width: BODY.rim, alpha: open });
}

function traceWires(ctx) {
  const { start, bend, end, aside } = TRACE;
  ctx.beginPath();
  for (const side of SIDES) {
    const turn = (side * TURN) / SIDES.length;
    const [out, along] = [[Math.sin(turn), -Math.cos(turn)], [Math.cos(turn), Math.sin(turn)]];
    ctx.moveTo(out[0] * start, out[1] * start);
    ctx.lineTo(out[0] * bend, out[1] * bend);
    ctx.lineTo(out[0] * end + along[0] * aside, out[1] * end + along[1] * aside);
  }
}

function drawDie(ctx, { open, filled }) {
  traceShape(ctx, SHAPE.die);
  line(ctx, { colour: COLOURS.edge, width: DIE.rim });
  traceWires(ctx);
  line(ctx, { colour: COLOURS.edge, width: TRACE.width });
  line(ctx, { colour: COLOURS.teal, width: TRACE.width, alpha: filled * TRACE.rest * (1 - open) });
  if (open > 0) line(ctx, { colour: COLOURS.ink, width: TRACE.width, alpha: open });
}

const bump = (phase, middle) => Math.max(0, 1 - Math.abs(phase - middle) / HEART.width) ** 2;

function beatOf(time) {
  const phase = (time % HEART.period) / HEART.period;
  return bump(phase, HEART.width) + bump(phase, HEART.width + HEART.second) * HEART.weaker;
}

function traceCore(ctx, half) {
  traceShape(ctx, cutSquare(half, CORE.cut * (half / CORE.half)));
}

function drawCore(ctx, { open, filled, time }) {
  const beat = open > 0 && time ? beatOf(time) * open : 0;
  const half = CORE.half * (1 + CORE.beat * beat + CORE.pop * Math.sin(Math.PI * open));
  traceCore(ctx, half * CORE.halo);
  paint(ctx, COLOURS.teal, CORE.haloAlpha * (1 + beat) * open);
  traceCore(ctx, half);
  paint(ctx, NIGHT);
  paint(ctx, COLOURS.teal, filled * CORE.light * (1 - open));
  paint(ctx, COLOURS.ink, open);
  line(ctx, { colour: COLOURS.dim, width: DIE.rim });
  if (open > 0) line(ctx, { colour: COLOURS.teal, width: DIE.rim, alpha: open });
}

function drawStatus(ctx, { open, time }) {
  const lights = !time || time % STATUS.period < STATUS.on;
  ctx.beginPath();
  ctx.arc(STATUS.x, STATUS.y, STATUS.radius, 0, TURN);
  paint(ctx, COLOURS.red, lights ? 1 - open : STATUS.dark * (1 - open));
  paint(ctx, COLOURS.teal, open);
}

export function drawChip(ctx, look) {
  const { at, scale, lit } = look;
  const full = { ...look, open: Number(look.open), filled: lit.filter(Boolean).length / COUNT };
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.scale(scale, scale);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  drawPins(ctx, full);
  drawBody(ctx, full);
  drawDie(ctx, full);
  drawCore(ctx, full);
  drawStatus(ctx, full);
  ctx.restore();
}
