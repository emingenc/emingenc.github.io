import { areaOf, halfOf, sideOf } from '../geometry.js';
const CORNERS = 3;
export const SLIVER = 0.05;
function splitPocket({ shape, foes }, line) {
const shapes = [halfOf(shape, line, 1), halfOf(shape, line, -1)];
if (shapes.some((part) => part.length < CORNERS || areaOf(part) < SLIVER)) return null;
const left = foes.filter((foe) => sideOf(line, [foe.x, foe.y]) > 0);
const right = foes.filter((foe) => !left.includes(foe));
return [{ shape: shapes[0], foes: left }, { shape: shapes[1], foes: right }];
}
export function cutPockets(pockets, line) {
const kept = [];
const freed = [];
for (const pocket of pockets) {
const halves = splitPocket(pocket, line);
if (!halves) kept.push(pocket);
else {
kept.push(...halves.filter((half) => half.foes.length));
freed.push(...halves.filter((half) => !half.foes.length).map((half) => half.shape));
}
}
return { kept, freed };
}
export function cutAll(pockets, lines) {
const freed = [];
let kept = pockets;
for (const line of lines) {
const cut = cutPockets(kept, line);
kept = cut.kept;
freed.push(...cut.freed);
}
return { kept, freed };
}
export function claim(room, { shape, slide, burst }) {
const part = { shape, slide, born: room.time, share: areaOf(shape) / room.total, burst };
room.claimed.push(part);
return part;
}
