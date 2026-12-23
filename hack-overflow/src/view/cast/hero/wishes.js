import { hold } from '../springs.js';
import { along, wayTo } from '../ways.js';

export const FACE = { rest: 0.92, dash: 0.45, out: 0.12, least: 0.12 };

const FOE = { aside: 1.1, tilt: 0.6, least: -0.15, most: 0.6 };
const DUCK = { near: 1.1, far: 2.1, crouch: 0.85 };
const READY = 0.95;
const CHEER = { crouch: -0.25, tilt: 0.55, aside: 0.07, high: 0.36, blade: 0.5, palm: 0.26, low: -0.2 };
export const LANDED = 1.2;
const REST = { lean: 0.07, wide: 0.17, fore: 0.1, high: -0.3 };
const AIM = { crouch: 0.8, lean: 0.5, most: 0.6, reach: 0.34, blade: 0.46, back: 0.26, wide: 0.12, high: -0.16 };
const LOOK_UP = { dash: 1.15, least: -0.2, most: 0.95 };

const nearestTo = (point, foes) => {
  const far = ({ x: left, y: top }) => Math.hypot(left - point[0], top - point[1]);
  const [nearest] = [...foes].sort((one, other) => far(one) - far(other));
  return nearest ? { way: wayTo(point, [nearest.x, nearest.y]), far: far(nearest) } : null;
};

const inStand = ({ way, up }, vector) => [along(vector, way), along(vector, up)];
const heightOf = (stand, vector) => {
  const [aside, high] = inStand(stand, vector);
  return Math.atan2(high, Math.abs(aside));
};
const headOf = ({ stand, points }) => points?.head ?? stand.at;

function faceFoe(body) {
  const nearest = nearestTo(headOf(body), body.room.foes);
  if (!nearest) return;
  const [aside] = inStand(body.stand, nearest.way);
  if (Math.abs(aside) > FOE.aside) body.facing = Math.sign(aside);
}

export function restWish(body) {
  const { springs, stand, room } = body;
  const [ahead, open] = [Math.cos(springs.yaw.value), Math.sin(springs.yaw.value)];
  const nearest = nearestTo(headOf(body), room.foes);
  const duck = nearest ? hold((DUCK.far - nearest.far) / (DUCK.far - DUCK.near), 0, 1) : 0;
  return {
    crouch: DUCK.crouch * duck, lean: REST.lean * ahead,
    tilt: nearest ? hold(heightOf(stand, nearest.way) * FOE.tilt, FOE.least, FOE.most) : 0,
    grip: [REST.fore * ahead - REST.wide * open, REST.high], palm: [REST.fore * ahead + REST.wide * open, REST.high], blade: [0, 0],
  };
}

function aimWish(body, dir) {
  const [aside, high] = inStand(body.stand, dir);
  if (Math.abs(aside) > FACE.least) body.facing = Math.sign(aside);
  const lean = hold(Math.atan2(aside, high) * AIM.lean, -AIM.most, AIM.most);
  return {
    crouch: AIM.crouch, lean, tilt: hold(heightOf(body.stand, dir) + Math.abs(lean), LOOK_UP.least, LOOK_UP.most),
    grip: [aside * AIM.reach, high * AIM.reach], blade: [aside * AIM.blade, high * AIM.blade],
    palm: [-aside * AIM.back - body.facing * AIM.wide, AIM.high],
  };
}

function cheerWish(body) {
  const { facing } = body;
  return {
    ...restWish(body), crouch: CHEER.crouch, tilt: CHEER.tilt, grip: [facing * CHEER.aside, CHEER.high], blade: [0, CHEER.blade],
    palm: [-facing * CHEER.palm, CHEER.low],
  };
}

function readyWish(body, paths) {
  const path = paths.find(({ who }) => who === body.who);
  if (path) return aimWish(body, path.dir);
  if (body.mode === 'stand') faceFoe(body);
  return restWish(body);
}

export function wishOf(body, { aim, hole }) {
  if (body.wonFor !== null) return hole ? { ...restWish(body), crouch: READY } : cheerWish(body);
  if (body.mode === 'dash') return { ...restWish(body), tilt: LOOK_UP.dash };
  if (body.mode === 'build') return restWish(body);
  const wish = readyWish(body, aim.preview?.paths ?? []);
  return body.mode === 'stand' ? wish : { ...wish, crouch: LANDED };
}
