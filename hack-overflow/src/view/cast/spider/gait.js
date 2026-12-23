import { hold, mix, mixPoint, smooth } from '../springs.js';
import { placeOn, seenFrom } from '../wall.js';
import { moved } from '../ways.js';

const HOMES = [
  { home: 1.3, spread: 0.42 }, { home: 0.58, spread: 0.66 }, { home: -0.55, spread: 0.66 }, { home: -1.38, spread: 0.42 },
];
const HALF_BEAT = 0.5;
const RIPPLE = 0.025;
const NEAR = 1;
const FAR = -1;
const STRIDE = { least: 0.74, gain: 0.115, most: 2.4 };
const STANCE = { walk: 0.62, run: 0.5, slow: 2, fast: 14 };
const SWING = { least: 0.045, most: 0.2, high: 0.24, gain: 0.012, highest: 0.4 };
const MOST_BEATS = 8;
const TURN = { beats: 0.45, still: 1 };
const LOOK_AHEAD = 0.3;
const AROUND = 0.3;
const AIR_RATE = 22;
const NEARER = 0.12;

export const TOUCH_DOWN = 0.07;

export function createLegs() {
  return [NEAR, FAR].flatMap((side) => HOMES.map(({ home, spread }, row) => {
    const isEven = (row % 2 === 0) === (side === NEAR);
    return {
      row, side, home, spread, beat: (isEven ? 0 : HALF_BEAT) + row * RIPPLE,
      state: 'air', foot: [0, 0], deep: side * spread, part: 0, steps: 0, from: null, done: 0, total: 0,
    };
  }));
}

function paceOf({ speed, turning }) {
  const fast = Math.abs(speed);
  const stride = Math.min(STRIDE.most, STRIDE.least + STRIDE.gain * fast);
  const turns = Math.max(0, Math.abs(turning) - TURN.still) * TURN.beats;
  const beats = Math.min(MOST_BEATS, fast / stride + turns);
  const stance = mix(STANCE.walk, STANCE.run, hold((fast - STANCE.slow) / (STANCE.fast - STANCE.slow), 0, 1));
  return { stance, beats, half: beats > 0 ? Math.min(LOOK_AHEAD, stance / beats / 2) : 0 };
}

const homeOf = ({ home, side, spread }, yaw) => home * Math.cos(yaw) - side * spread * Math.sin(yaw);
const depthOf = ({ home, side, spread }, yaw) => home * Math.sin(yaw) + side * spread * Math.cos(yaw);

function timeLeft({ done, total, part }, { beats }) {
  const due = beats > 0 ? (1 - part) / beats : Infinity;
  return Math.min((1 - done) * total, Math.max(due, (1 - done) * SWING.least));
}

function landingOf(leg, { place, speed, yaw, turning, pace }, left) {
  const ahead = left + pace.half;
  return place + speed * ahead + homeOf(leg, hold(yaw + turning * ahead, 0, Math.PI));
}

function lift(leg, wall, total) {
  const from = { foot: leg.foot, deep: leg.deep, place: wall.placeOf(leg.foot) };
  Object.assign(leg, { state: 'step', from, done: 0, total });
}

function plant(leg, wall, { along, yaw }) {
  Object.assign(leg, { state: 'down', foot: wall.pointAt(along), deep: depthOf(leg, yaw) });
}

function land(leg, walk, along) {
  const { wall, place, yaw } = walk;
  for (let share = 1; share > 0; share -= NEARER) {
    plant(leg, wall, { along: mix(place, along, share), yaw });
    if (!walk.isTorn(leg)) return;
  }
}

function awayFrom(wall, { from, done }, along) {
  return wall.standAt(from.place + wall.between(from.place, along) * smooth(done), AROUND).up;
}

function step(leg, walk, seconds) {
  const { wall, speed, yaw, pace } = walk;
  const wait = timeLeft(leg, pace);
  const along = landingOf(leg, walk, Math.max(0, wait - seconds));
  if (seconds >= wait) {
    land(leg, walk, along);
    return;
  }
  leg.done += (1 - leg.done) * (seconds / wait);
  const high = Math.min(SWING.highest, SWING.high + SWING.gain * Math.abs(speed)) * Math.sin(Math.PI * leg.done);
  leg.foot = moved(mixPoint(leg.from.foot, wall.pointAt(along), smooth(leg.done)), awayFrom(wall, leg, along), high);
  leg.deep = mix(leg.from.deep, depthOf(leg, yaw), smooth(leg.done));
}

function float(leg, { frame, goal }, seconds) {
  const near = 1 - Math.exp(-AIR_RATE * seconds);
  const foot = placeOn(frame, mixPoint(seenFrom(frame, leg.foot), goal, near));
  Object.assign(leg, { state: 'air', foot, deep: mix(leg.deep, goal[2], near) });
}

function moveLeg(leg, walk, seconds) {
  const { wall, pace, clock } = walk;
  const before = leg.part;
  leg.part = (((clock + leg.beat) % 1) + 1) % 1;
  const goal = walk.goalOf(leg);
  if (goal) {
    float(leg, { ...walk, goal }, seconds);
    return;
  }
  if (leg.state === 'air') lift(leg, wall, TOUCH_DOWN);
  const isDue = leg.state === 'down' && leg.part >= pace.stance && before < pace.stance;
  if (isDue || (leg.state === 'down' && walk.isTorn(leg))) {
    lift(leg, wall, hold((1 - pace.stance) / Math.max(pace.beats, 1), SWING.least, SWING.most));
    leg.steps += 1;
  }
  if (leg.state === 'step') step(leg, walk, seconds);
}

export function moveLegs(legs, walk, seconds) {
  const pace = paceOf(walk);
  const clock = walk.clock + pace.beats * seconds;
  for (const leg of legs) moveLeg(leg, { ...walk, pace, clock }, seconds);
  return clock;
}

export function placeLegs(legs, wall, { place, yaw }) {
  for (const leg of legs) plant(leg, wall, { along: place + homeOf(leg, yaw), yaw });
}
