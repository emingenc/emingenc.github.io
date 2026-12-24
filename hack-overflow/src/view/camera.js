import { hold } from './cast/springs.js';
import { groundOf, isWide } from './layout.js';
const BOARD_VIEW = { width: 10.7, height: 14.5, reserved: 96, lift: 10 };
const LAYER_VIEW = { padX: 1.6, padY: 1.7, lift: 4 };
const SPOT_SPAN = 3.4;
const FLAT_ZOOM = 0.02;
const EASE = { gain: 4, power: 3 };
export function boardCamera({ width, height }) {
const { width: across, height: down, reserved, lift } = BOARD_VIEW;
const scale = Math.min(width / across, (height - reserved) / down);
return { x: 0, y: -lift / scale, s: scale };
}
export function layerCamera(size, { frame, shape, ground: { roof, below: hangs, rows } }) {
const { width, height } = size;
const [left, right] = extent(shape, 0);
const [top, bottom] = extent(shape, 1);
const { padX, padY, lift } = LAYER_VIEW;
const { above, below } = groundOf(size, rows);
const high = bottom - top + padY;
const low = isWide(size) ? 0 : Math.max(0, hangs - padY / 2);
const zoom = Math.min(width / (right - left + padX), (height - above - below) / (high + roof + low));
const half = (high * zoom) / 2;
const middle = hold(height / 2 + lift, above + roof * zoom + half, height - below - low * zoom - half);
return {
x: frame.x + ((left + right) / 2) * frame.k,
y: frame.y + ((top + bottom) / 2 - (middle - height / 2) / zoom) * frame.k,
s: zoom / frame.k,
};
}
export function extent(shape, axis) {
const values = shape.map((corner) => corner[axis]);
return [Math.min(...values), Math.max(...values)];
}
export function spotCamera({ width, height }, frame, at) {
const zoom = Math.min(width, height) / SPOT_SPAN;
return { x: frame.x + at[0] * frame.k, y: frame.y + at[1] * frame.k, s: zoom / frame.k };
}
export function targetCamera(target, size) {
if (target.view === 'layer') return layerCamera(size, target);
if (target.view === 'spot') return spotCamera(size, target.frame, target.at);
return boardCamera(size);
}
export const LOCK_COAST = 0.25;
export function flightCamera(flight, size) {
const coast = flight.kind === 'lock' ? LOCK_COAST : 0;
const progress = Math.min(1, flight.elapsed / (flight.seconds + coast));
const to = targetCamera(flight.to, size);
if (progress >= 1) return to;
return between(targetCamera(flight.from, size), to, easeInOut(progress));
}
function easeInOut(progress) {
const { gain, power } = EASE;
if (progress < 1 / 2) return gain * progress ** power;
return 1 - (2 - 2 * progress) ** power / 2;
}
function between(from, to, eased) {
const scale = from.s * (to.s / from.s) ** eased;
const flat = Math.abs(to.s / from.s - 1) < FLAT_ZOOM;
const rest = flat ? 1 - eased : (1 / scale - 1 / to.s) / (1 / from.s - 1 / to.s);
return { x: to.x + (from.x - to.x) * rest, y: to.y + (from.y - to.y) * rest, s: scale };
}
const EDGE = 10;
export function viewSize(size, safe) {
return {
...size,
width: size.width - safe.left - safe.right - 2 * EDGE,
height: size.height - safe.top - safe.bottom,
};
}
export function inSafeArea(camera, safe) {
return {
...camera,
x: camera.x - (safe.left - safe.right) / 2 / camera.s,
y: camera.y - (safe.top - safe.bottom) / 2 / camera.s,
};
}
