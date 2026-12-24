import { hold, mix, mixPoint, smooth } from '../springs.js';
import { along, moved, turnWay, unitOf, wayTo } from '../ways.js';
import { breathOf } from './idle.js';
import { airPoints, bentPoints, carriedTo, dashPoints, limpPoints, standPoints, turnBetween } from './poses.js';
import { FACE, LANDED } from './wishes.js';
const FULL_TURN = Math.PI * 2;
const STANCE = 0.35;
const BUILD = { seconds: 0.3 };
const LAND = { seconds: 0.17, stick: 0.07, tuck: 0.2 };
const TUMBLE = { least: 0.28, speed: 36, tuck: 0.3, rise: 0.9 };
const BLOW = { near: 1.3, up: 1, aside: 0.5, thrown: 0.4, flight: -0.5 };
const SNATCH = 2.5;
const FALL = { seconds: 0.95, still: 0.5, far: 0.9, turn: 0.9, whole: 0.3 };
const LEAP = { from: 0.3, seconds: 0.28, tuck: 0.25, small: 0.13, loose: 0.1 };
const NEARLY_BACK = 2.5;
const LEANING = 0.1;
const valuesOf = (springs) => springs.map(({ value }) => value);
const backwards = ({ facing, hand }) => -facing * hand;
export function standing(body) {
const { crouch, lean, yaw, grip, palm, blade } = body.springs;
return standPoints(body, {
crouch: crouch.value, lean: lean.value, ahead: Math.cos(yaw.value), lift: breathOf(body), weight: body.idle.weight.value,
grip: valuesOf(grip), palm: valuesOf(palm), blade: valuesOf(blade),
});
}
const arrow = ({ base, since, facing, hand }, path, done) => dashPoints(base, path, { done, since, back: facing * hand });
function landing(body) {
const { base, since, turn } = body;
const goal = standing(body);
const loose = smooth((since - LAND.stick) / (LAND.seconds - LAND.stick));
const points = airPoints(base, goal, { done: since / LAND.seconds, turn, tuck: LAND.tuck });
return { ...points, tip: mixPoint(base.tip, goal.tip, loose) };
}
function tumbling(body) {
const { base, since, turn, lasts, stand } = body;
const rise = [stand.up[0] * TUMBLE.rise, stand.up[1] * TUMBLE.rise];
return airPoints(base, standing(body), { done: since / lasts, turn, tuck: TUMBLE.tuck, rise });
}
const falling = ({ base, goal, since, turn }) => airPoints(base, goal, { done: since / FALL.still, turn, tuck: 0 });
const leaping = ({ base, goal, since, turn }) => airPoints(base, goal, { done: since / LEAP.seconds, turn, tuck: LEAP.tuck });
const MODES = {
build: { pointsOf: standing, lasts: BUILD.seconds, next: 'stand' },
stand: { pointsOf: standing },
dash: { pointsOf: (body) => arrow(body, body.path, body.path.done ?? 0) },
land: { pointsOf: landing, lasts: LAND.seconds, next: 'stand' },
tumble: { pointsOf: tumbling, next: 'stand' },
fall: { pointsOf: falling, lasts: FALL.seconds, next: 'gone' },
leap: { pointsOf: leaping, lasts: LEAP.seconds, next: 'gone' },
gone: { pointsOf: ({ points }) => points },
};
export function begin(body, mode, more = {}) {
Object.assign(body, { mode, since: 0, base: body.points, lasts: MODES[mode].lasts ?? Infinity, hurry: 1 }, more);
}
export const pointsNow = (body) => MODES[body.mode].pointsOf(body);
export function moveTo(body, point) {
body.place = body.wall.placeOf(point);
body.stand = body.wall.standAt(body.place, STANCE);
}
const pathOf = ({ who }, paths) => paths.find((path) => path.who === who);
function faceAfter(body, { to, dir }) {
const { way } = body.wall.standAt(body.wall.placeOf(to), STANCE);
const ahead = along(dir, way);
if (Math.abs(ahead) > FACE.least) body.facing = Math.sign(ahead);
}
function swingOf(body, base) {
const turn = turnBetween(base, standing(body));
const sense = -backwards(body);
const isWrongWay = Math.abs(turn) > NEARLY_BACK && Math.sign(turn) !== sense;
return isWrongWay ? turn + sense * FULL_TURN : turn;
}
function pushOf({ stand, points }, place, path) {
if (path) return [-path.dir[0], -path.dir[1]];
const away = Math.sign(along(wayTo(place, points.hip), stand.way)) || 1;
return unitOf(moved([stand.up[0] * BLOW.up, stand.up[1] * BLOW.up], stand.way, away * BLOW.aside));
}
function bentBy(body, place, path) {
const { hip, neck } = body.points;
const way = pushOf(body, place, path);
const side = [-way[1], way[0]];
const lean = along(wayTo(hip, neck), side);
const sense = Math.abs(lean) > LEANING ? Math.sign(lean) : -backwards(body);
const at = moved(neck, way, path ? BLOW.flight : BLOW.thrown);
return bentPoints(at, { way, side: [side[0] * sense, side[1] * sense] });
}
const isStruck = ({ points }, place, path) => Math.hypot(...wayTo(path?.head ?? points.hip, place)) < BLOW.near;
const HEARD = {
dash(body, { paths }) {
const path = pathOf(body, paths);
begin(body, 'dash', { path, hurry: body.mode === 'tumble' ? SNATCH : 1 });
faceAfter(body, path);
},
cut(body, { paths }) {
const path = pathOf(body, paths);
const base = arrow(body, path, path.length);
moveTo(body, path.to);
Object.assign(body.springs.crouch, { value: LANDED, speed: 0 });
begin(body, 'land', { base, turn: swingOf(body, base) });
},
hit(body, { x: left, y: top, paths }) {
const [place, path] = [[left, top], paths && pathOf(body, paths)];
const base = isStruck(body, place, path) ? bentBy(body, place, path) : body.points;
const goal = standing(body);
const lasts = Math.max(TUMBLE.least, Math.hypot(...wayTo(base.hip, goal.hip)) / TUMBLE.speed);
begin(body, 'tumble', { base, lasts, turn: turnBetween(base, goal) + backwards(body) * FULL_TURN });
},
lost(body) {
const { base } = body;
const way = turnWay(unitOf(wayTo(base.hip, base.neck)), backwards(body) * FALL.turn);
const hip = moved(base.hip, unitOf(wayTo(base.head, base.hip)), FALL.far);
const goal = limpPoints(hip, { way, side: [-way[1], way[0]] });
begin(body, 'fall', { base, goal, turn: turnBetween(base, goal) });
},
won(body) {
body.wonFor = 0;
},
};
export const hear = (body, event) => HEARD[event.type]?.(body, event);
export function stepMode(body, seconds, hole) {
body.since += seconds;
if (body.wonFor !== null) body.wonFor += seconds;
if (body.since >= body.lasts) begin(body, MODES[body.mode].next);
if (body.mode !== 'stand' || !hole || body.wonFor === null || body.wonFor < LEAP.from) return;
begin(body, 'leap', { goal: carriedTo(body.points, hole), turn: backwards(body) * FULL_TURN });
}
export function wholeOf({ mode, since }) {
if (mode === 'build') return hold(since / BUILD.seconds, 0, 1);
if (mode === 'fall') return hold(1 - (since - FALL.whole) / (FALL.seconds - FALL.whole), 0, 1);
return 1;
}
const HOLDS = {
dash: ({ points }) => points.tip,
tumble: ({ points, stand, since, lasts }) => mixPoint(points.hip, stand.at, smooth(since / lasts)),
fall: ({ points }) => points.hip,
leap: ({ points, stand, since }) => mixPoint(stand.at, points.hip, smooth(since / LEAP.loose)),
};
export const heldAt = (body) => HOLDS[body.mode]?.(body) ?? body.stand.at;
export const sizeOf = ({ mode, since }) => (mode === 'leap' ? mix(1, LEAP.small, hold(since / LEAP.seconds, 0, 1) ** 2) : 1);
