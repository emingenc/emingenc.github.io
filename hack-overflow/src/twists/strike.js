import { halfOf, holds } from '../core/geometry.js';
import { hurt } from '../core/room/hurt.js';
import { wallsOf } from '../core/walls.js';
const PLAN = { first: 2.5, every: 6, warn: 1 };
const LEAST_WARN = 0.7;
const ROUNDING = 1e-9;
const CORNERS = 3;
function planOf({ spec }) {
const plan = { ...PLAN, ...spec.plan?.strike };
return { ...plan, warn: Math.max(LEAST_WARN, plan.warn) };
}
export function createStrike(room) {
return { wait: planOf(room).first, parts: null, left: 0, seconds: 0, past: Infinity };
}
const isShape = (shape) => shape.length >= CORNERS;
const overlapOf = (shape, other) => wallsOf(other)
.reduce((part, { from, normal }) => beyondOf({ shape: part }, { at: from, into: normal }), shape);
const onOpenGround = ({ pockets }, parts) => parts
.map((part) => ({ ...part, open: pockets.map((pocket) => overlapOf(part.shape, pocket.shape)).filter(isShape) }));
export function strikeOf(room) {
const { parts, left, seconds } = room.own?.strike ?? {};
return parts && !room.over ? { parts: onOpenGround(room, parts), left, seconds } : null;
}
export function windOf(room) {
const { parts, left, seconds, past = Infinity } = room.own?.strike ?? {};
return { wind: parts ? 1 - left / seconds : 0, past };
}
export const partAt = (parts, point) => parts.find(({ open }) => open.some((piece) => holds(piece, point)));
function blow(room, parts) {
room.events.push({ type: 'strike', parts });
if (room.dash || room.grace > 0) return;
for (const who of ['hero', 'twin']) {
const body = room[who];
const part = body && partAt(parts, [body.x, body.y]);
if (!part) continue;
hurt(room, { by: 'strike', who, x: body.x - part.way[0], y: body.y - part.way[1] });
return;
}
}
const without = (now) => ({ ...now, parts: null, left: 0 });
const openParts = (room, parts) => onOpenGround(room, parts).filter(({ open }) => open.length);
function burn(room, now, seconds) {
const left = now.left - seconds;
if (room.hearts < now.hearts) return without(now);
if (left > ROUNDING) return { ...now, left };
const parts = openParts(room, now.parts);
if (!parts.length) return without(now);
blow(room, parts);
return { ...without(now), past: 0 };
}
function light(room, now, partsOf) {
const { every, warn } = planOf(room);
const parts = openParts(room, partsOf(room).filter(({ shape }) => isShape(shape)));
if (!parts.length) return { ...now, wait: every };
room.events.push({ type: 'warn', parts, seconds: warn });
return { ...now, wait: every, parts, left: warn, seconds: warn, hearts: room.hearts };
}
export function stepStrike(room, seconds, partsOf) {
const was = room.own.strike;
const isFree = !room.dash && room.grace <= 0;
const now = { ...was, wait: isFree ? was.wait - seconds : was.wait, past: was.past + seconds };
let next = now;
if (was.parts) next = burn(room, now, seconds);
else if (isFree && now.wait <= ROUNDING) next = light(room, now, partsOf);
room.own = { ...room.own, strike: next };
}
export function stripOf({ shape }, { at, way, width }) {
const lineAt = (aside) => {
const from = [at[0] - way[1] * aside, at[1] + way[0] * aside];
return { from, to: [from[0] + way[0], from[1] + way[1]] };
};
return halfOf(halfOf(shape, lineAt(-width / 2), 1), lineAt(width / 2), -1);
}
export function beyondOf({ shape }, { at, into }) {
return halfOf(shape, { from: at, to: [at[0] + into[1], at[1] - into[0]] }, 1);
}
