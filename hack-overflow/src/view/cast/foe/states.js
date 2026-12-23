import { segmentDistance } from '../../../core/geometry.js';
import { foeIsOpen, pressureOf } from '../../../core/room.js';
import { createSpring, follow, hold, mix, smooth } from '../springs.js';

const SWELL = { empty: 0.92, full: 1.08, rest: 1, rate: 14, damping: 0.6 };
const SHIVER = { from: 0.7, side: 0.027, down: 0.012, sideRate: 61, downRate: 47 };
const FOLD = { rate: 14, damping: 0.8 };
const BREAK = 0.3;
const LUNGE = [
  { at: 0, part: 1 }, { at: 0.03, part: 1 }, { at: 0.12, part: 0.3 }, { at: 0.2, part: -0.14 }, { at: 0.28, part: 0.05 },
  { at: 0.35, part: 0 },
];
const OVER = LUNGE.at(-1).at;
const BLOW = { far: 0.52, grow: 0.5 };

export function createStates(room, foe) {
  const shielded = !foeIsOpen(room, foe);
  const press = shielded ? 0 : hold(pressureOf(room, foe), 0, 1);
  return {
    shielded, press, swell: createSpring(shielded ? SWELL.rest : mix(SWELL.empty, SWELL.full, press)),
    fold: createSpring(shielded ? 1 : 0), broke: BREAK, struck: OVER, toHero: [0, 0], lunge: 0, size: 1, shiver: [0, 0],
  };
}

function lungeAt(struck) {
  const time = Math.max(0, struck);
  const next = LUNGE.findIndex(({ at }) => at > time);
  if (next < 0) return 0;
  const [from, to] = [LUNGE[next - 1], LUNGE[next]];
  return mix(from.part, to.part, smooth((time - from.at) / (to.at - from.at)));
}

function followShield(states, { room, foe }, seconds) {
  const shielded = !foeIsOpen(room, foe);
  states.broke = states.shielded && !shielded ? 0 : Math.min(BREAK, states.broke + seconds);
  states.shielded = shielded;
  follow(states.fold, shielded ? 1 : 0, { ...FOLD, seconds });
}

function followPressure(states, { room, foe }, seconds) {
  const { shielded } = states;
  states.press = shielded ? 0 : hold(pressureOf(room, foe), 0, 1);
  const goal = shielded ? SWELL.rest : mix(SWELL.empty, SWELL.full, states.press);
  follow(states.swell, goal, { ...SWELL, seconds });
}

function shake({ shiver, press }, { time, phase, calm }) {
  const much = calm ? 0 : hold((press - SHIVER.from) / (1 - SHIVER.from), 0, 1);
  shiver[0] = much * SHIVER.side * Math.sin(time * SHIVER.sideRate + phase);
  shiver[1] = much * SHIVER.down * Math.sin(time * SHIVER.downRate + phase);
}

function measure(states) {
  states.lunge = lungeAt(states.struck);
  const swell = hold(states.swell.value, SWELL.empty, SWELL.full);
  states.size = swell * (1 + BLOW.grow * states.lunge);
}

export function stepStates(rig, seconds) {
  const { states } = rig;
  states.struck = states.struck < 0 ? 0 : Math.min(OVER, states.struck + seconds);
  followShield(states, rig, seconds);
  followPressure(states, rig, seconds);
  shake(states, rig);
  measure(states);
}

function isNearest({ room, foe }, { x, y }) {
  const gapOf = (one) => Math.hypot(one.x - x, one.y - y);
  return room.foes.includes(foe) && room.foes.every((other) => gapOf(other) >= gapOf(foe));
}

function victimOf(room, { x, y, paths }) {
  if (!paths) return room.hero;
  const gapOf = ({ from, head }) => segmentDistance([x, y], { from, to: head ?? from });
  const struck = paths.reduce((best, path) => (gapOf(path) < gapOf(best) ? path : best));
  return room[struck.who] ?? room.hero;
}

export function hearStates(rig, event) {
  if (event.type !== 'hit' || event.by !== 'foe' || !isNearest(rig, event)) return;
  const { states, foe, room } = rig;
  const hero = victimOf(room, event);
  const [dx, dy] = [hero.x - foe.x, hero.y - foe.y];
  const far = Math.hypot(dx, dy) || 1;
  states.toHero = [dx / far, dy / far];
  states.struck = -1;
  measure(states);
}

export function shiftOf({ states }, out) {
  const { toHero, lunge, shiver } = states;
  out[0] = toHero[0] * lunge * BLOW.far + shiver[0];
  out[1] = toHero[1] * lunge * BLOW.far + shiver[1];
  return out;
}

export const breakingOf = ({ states }) => states.broke / BREAK;
