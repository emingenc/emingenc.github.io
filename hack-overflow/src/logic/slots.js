import { rightText } from './plates.js';
export const EMPTY = { state: 'open', plate: null };
const replaced = (list, index, value) => list.map((old, at) => (at === index ? value : old));
export const isEmpty = (slot) => slot?.state === 'open' && slot.plate === null;
export const seatOf = (work, block) => work.slots.findIndex(({ plate }) => work.plates[plate]?.block === block);
export const textAt = (work, index) => work.plates[work.slots[index].plate]?.text ?? null;
export const isRight = (work, index) => textAt(work, index) === rightText(work.problem, index);
export const isFull = (work) => !work.slots.some(isEmpty);
export function nextEmpty(slots, from) {
const order = [...slots.keys()];
return [...order.slice(from + 1), ...order.slice(0, from + 1)].find((index) => isEmpty(slots[index])) ?? null;
}
export function putPlate(work, plate) {
if (work.glow === null) return work;
const slots = replaced(work.slots, work.glow, { state: 'open', plate });
return { ...work, slots, trail: [...work.trail, work.glow], glow: nextEmpty(slots, work.glow) };
}
export function takeOut(work, target) {
return { ...work, slots: replaced(work.slots, target, EMPTY), glow: target, trail: work.trail.filter((index) => index !== target) };
}
function changePlate(work, target, plate) {
const { slots, trail } = takeOut(work, target);
return { ...work, slots: replaced(slots, target, { state: 'open', plate }), trail: [...trail, target] };
}
export function touchPlate(work, plate) {
if (!(plate in work.plates) || work.struck.includes(plate)) return work;
const seat = seatOf(work, work.plates[plate].block);
if (seat < 0) return putPlate(work, plate);
const placed = work.slots[seat];
if (placed.state !== 'open') return work;
return placed.plate === plate ? takeOut(work, seat) : changePlate(work, seat, plate);
}
export function fixPlate(work, target, plate) {
const inTheWay = new Set([seatOf(work, work.plates[plate].block), target].filter((index) => work.slots[index] && !isEmpty(work.slots[index])));
const cleared = [...inTheWay].reduce((now, index) => takeOut(now, index), work);
const slots = replaced(cleared.slots, target, { state: 'fixed', plate });
return { ...cleared, slots, glow: nextEmpty(slots, -1) };
}
export function touchSlot(work, index) {
const slot = work.slots[index];
if (slot?.state !== 'open') return work;
if (!isEmpty(slot)) return takeOut(work, index);
return work.glow === index ? work : { ...work, glow: index };
}
export const undo = (work) => (work.trail.length > 0 ? takeOut(work, work.trail.at(-1)) : work);
