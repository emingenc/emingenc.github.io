import { sizeOf } from '../../../core/room.js';
import { gapTo, wallsOf } from '../../../core/walls.js';
import { hold, mix } from '../springs.js';
const MARGIN = 0.17;
const LEAST = 0.02;
const FAR = 1.1;
const GIVE = { back: 0.35, area: 0.62, boss: 0.75 };
const LAPS = 2;
const LET_GO = 0.12;
const STILL = [1, 0, 0, 1, 0, 0];
const matrix = [...STILL];
export function nearWalls(foe, far) {
const near = [];
for (const wall of wallsOf(foe.pocket.shape)) {
const gap = gapTo(wall, [foe.x, foe.y]);
const free = Math.max(LEAST, gap - MARGIN, gap / 2);
if (free < far) near.push({ normal: wall.normal, free });
}
return near;
}
function farOf(points, normal) {
let far = LEAST;
for (const point of points) far = Math.max(far, -point[0] * normal[0] - point[1] * normal[1]);
return far;
}
function push(points, normal, { flat, back }) {
for (const point of points) {
const step = (point[0] * normal[0] + point[1] * normal[1]) * (flat - 1) + back;
point[0] += normal[0] * step;
point[1] += normal[1] * step;
}
}
function pressOn(body, { normal, free }) {
const far = farOf(body.outline, normal);
if (far <= free) return;
const back = (far - free) * GIVE.back;
const flat = Math.min(1, Math.max(GIVE.area / body.area, (free + back) / far));
body.area *= flat;
push(body.outline, normal, { flat, back });
push(body.frame, normal, { flat, back });
}
function sizeIn(walls, outline) {
let size = 1;
for (const { normal, free } of walls) size = Math.min(size, free / farOf(outline, normal));
return size;
}
export function pressBy(foe, outline) {
const walls = nearWalls(foe, FAR * sizeOf(foe));
if (!walls.length) return null;
const [middle, right, down] = [[0, 0], [1, 0], [0, 1]];
const body = { outline, frame: [middle, right, down], area: 1 };
for (let lap = 0; lap < LAPS; lap++) for (const wall of walls) pressOn(body, wall);
const size = Math.max(foe.boss ? GIVE.boss : 0, sizeIn(walls, outline));
const stepOf = (end) => [(end[0] - middle[0]) * size, (end[1] - middle[1]) * size];
return [...stepOf(right), ...stepOf(down), middle[0] * size, middle[1] * size];
}
function heldBy({ states, burst, calm }) {
if (burst === null) return 1 - hold(states.lunge, 0, 1);
return calm ? 1 : 1 - hold(burst / LET_GO, 0, 1);
}
export function pressOf(rig) {
const press = rig.press ?? STILL;
const held = heldBy(rig);
for (let i = 0; i < matrix.length; i++) matrix[i] = mix(STILL[i], press[i], held);
return matrix;
}
export function pressPoint(rig, [left, top]) {
const [rightX, rightY, downX, downY, middleX, middleY] = pressOf(rig);
return [left * rightX + top * downX + middleX, left * rightY + top * downY + middleY];
}
export function pressSize(rig) {
const [rightX, rightY, downX, downY] = pressOf(rig);
return Math.sqrt(Math.abs(rightX * downY - rightY * downX));
}
