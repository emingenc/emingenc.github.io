import { roomById } from '../../core/levels.js';
import { hold, mix, smooth } from '../cast/springs.js';
import { sectorColour } from '../palette.js';
import { iconScale, lockPlace } from './icons.js';

export const CLICK = 0.12;
const DONE = 0.82;
const SQUASH = { from: CLICK, seconds: 0.14, wide: 0.28, flat: 0.24 };
const SWING = { from: 0.16, seconds: 0.36 };
const DROP = { from: 0.54, seconds: 0.26, down: 34, side: 5, tilt: 0.7, back: 7 };
const LIGHT = { from: 0.6, seconds: 0.22 };
const LOCK = { size: 12, big: 17 };

const partOf = (age, { from, seconds }) => hold((age - from) / seconds, 0, 1);

function squash(ctx, age) {
  const pressed = Math.sin(partOf(age, SQUASH) * Math.PI);
  ctx.scale(1 + SQUASH.wide * pressed, 1 - SQUASH.flat * pressed);
}

function fallOf(age) {
  const done = partOf(age, DROP);
  return {
    x: DROP.side * done, y: DROP.down * done * done - DROP.back * Math.sin(done * Math.PI),
    tilt: DROP.tilt * done, alpha: 1 - done * done,
  };
}

function drawShow(pen, room, age) {
  const { ctx } = pen;
  const { pixel } = iconScale(pen, room);
  const rest = mix(LOCK.size, LOCK.big, smooth(age / CLICK)) * pixel;
  const { size, lift, alpha } = lockPlace(pen, room, rest);
  const fall = fallOf(age);
  if (alpha * fall.alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha * fall.alpha;
  ctx.translate(fall.x * pixel, fall.y * pixel - lift);
  ctx.rotate(fall.tilt);
  squash(ctx, age);
  pen.view.padlock([0, 0], { size, colour: sectorColour(room.sector), open: partOf(age, SWING) });
  ctx.restore();
}

function stepShow(show, seconds, state) {
  if (show.held?.age == null) return;
  const before = show.held.age;
  show.held.age += seconds;
  if (before < CLICK && show.held.age >= CLICK) show.held.burst();
  if (show.held.age >= DONE || state.run) show.held = null;
}

function unlock(show, burst, calm) {
  if (calm || !show.held) {
    burst();
    show.held = null;
    return;
  }
  Object.assign(show.held, { age: 0, burst });
}

export function createOpening(calm) {
  const show = { held: null };
  return {
    hold: (id) => { show.held = { id, age: null, burst: null }; },
    unlock: (burst) => unlock(show, burst, calm),
    step: (seconds, state) => stepShow(show, seconds, state),
    shut: () => show.held?.id ?? null,
    clicked: () => (show.held?.age ?? 0) >= CLICK,
    fresh() {
      if (!this.clicked()) return null;
      return { id: show.held.id, done: partOf(show.held.age, { from: CLICK, seconds: DONE - CLICK }) };
    },
    light: () => smooth(partOf(show.held?.age ?? 0, LIGHT)),
    draw: (pen) => show.held && drawShow(pen, roomById(show.held.id), show.held.age ?? 0),
  };
}
