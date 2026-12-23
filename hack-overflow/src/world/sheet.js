import { KERNEL, ROOMS } from '../core/levels.js';
import { ZONES } from './zones.js';
const SPARE = { board: 1.03, screen: 1.08 };
const UNDER_ROOM = 0.56;
const PIECES = [...ROOMS, KERNEL];
const HALF = 0.5;
const cornersOf = ({ x: midX, y: midY, k, shape }) => shape.map(([left, top]) => [midX + left * k, midY + top * k]);
const mix = (from, to, share) => from + (to - from) * share;
function boxAround(points) {
const [across, down] = [0, 1].map((axis) => points.map((point) => point[axis]));
const [left, top] = [Math.min(...across), Math.min(...down)];
return { left, top, width: Math.max(...across) - left, height: Math.max(...down) - top };
}
function sheetOnBoard({ shape, crop }, sector) {
const box = boxAround(PIECES.filter((room) => room.sector === sector).flatMap(cornersOf));
const height = Math.max(box.height, box.width / shape) * SPARE.board;
const width = height * shape;
return { left: box.left - (width - box.width) * crop[0], top: box.top - (height - box.height) * crop[1], width, height };
}
const BOARD_SHEETS = ZONES.map(sheetOnBoard);
export function boardMap({ camera, size, shift }, zone) {
const { left, top, width, height } = BOARD_SHEETS[zone];
return [
1 / (camera.s * width), 1 / (camera.s * height),
(camera.x - (size.width * HALF + shift.x) / camera.s - left) / width,
(camera.y - (size.height * HALF + shift.y) / camera.s - top) / height,
];
}
function keepInside(middle, share) {
const room = Math.max(0, (1 - share) / 2);
return HALF + Math.max(-room, Math.min(room, middle - HALF));
}
function mapAround({ width, height }, [wide, high], view) {
const across = keepInside(view[0], width / wide);
const down = keepInside(view[1], height / high);
return [1 / wide, 1 / high, across - (width * HALF) / wide, down - (height * HALF) / high];
}
export function screenMap(size, { shape, view, zoom = 1 }) {
const high = Math.max(size.height, size.width / shape) * SPARE.screen * zoom;
return mapAround(size, [high * shape, high], view);
}
function shiftInside(middle, start, end) {
const [least, most] = [-start, 1 - end];
return least > most ? (least + most) * HALF : Math.max(least, Math.min(most, middle));
}
export function roomMap({ at, unit }, corners, { shape, view }) {
const { left, top, width, height } = boxAround(corners);
const across = UNDER_ROOM / width;
const down = across * shape;
const middle = [shiftInside(view[0], left * across, (left + width) * across), shiftInside(view[1], top * down, (top + height) * down)];
return lookAt([across / unit, down / unit], middle, at);
}
function lookAt([perX, perY], view, [left, top]) {
return [perX, perY, view[0] - left * perX, view[1] - top * perY];
}
export function carriedMap([perX, perY, fromX, fromY], { rest, now }) {
const zoom = rest.unit / now.unit;
return [
perX * zoom, perY * zoom,
fromX + (rest.at[0] - now.at[0] * zoom) * perX, fromY + (rest.at[1] - now.at[1] * zoom) * perY,
];
}
export const placeAt = ([perX, perY, fromX, fromY], [left, top]) => [left * perX + fromX, top * perY + fromY];
export function mixMaps(from, to, { share, pixel }) {
const per = [0, 1].map((axis) => from[axis] * (to[axis] / from[axis]) ** share);
const [start, end] = [placeAt(from, pixel), placeAt(to, pixel)];
return lookAt(per, [mix(start[0], end[0], share), mix(start[1], end[1], share)], pixel);
}
