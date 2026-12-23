import { rightText } from './plates.js';

export const EMPTY = { state: 'open', plate: null };

const replaced = (list, index, value) => list.map((old, at) => (at === index ? value : old));

export const isEmpty = (slot) => slot?.state === 'open' && slot.plate === null;

const holdsBlock = (work, block) => ({ plate }) => work.plates[plate]?.block === block;

export const isInTray = (work, block) => !work.slots.some(holdsBlock(work, block));

const isFree = (work, plate) => plate in work.plates && isInTray(work, work.plates[plate].block) && !work.struck.includes(plate);

export const textAt = (work, index) => work.plates[work.slots[index].plate]?.text ?? null;

export const isRight = (work, index) => textAt(work, index) === rightText(work.problem, index);

export const isFull = (work) => !work.slots.some(isEmpty);

export function nextEmpty(slots, from) {
  const order = [...slots.keys()];
  return [...order.slice(from + 1), ...order.slice(0, from + 1)].find((index) => isEmpty(slots[index])) ?? null;
}

export function putPlate(work, plate) {
  if (work.glow === null || !isFree(work, plate)) return work;
  const slots = replaced(work.slots, work.glow, { state: 'open', plate });
  return { ...work, slots, trail: [...work.trail, work.glow], glow: nextEmpty(slots, work.glow) };
}

export function takeOut(work, target) {
  const { block } = work.plates[work.slots[target].plate];
  return {
    ...work, slots: replaced(work.slots, target, EMPTY), glow: target,
    trail: work.trail.filter((index) => index !== target),
    order: [block, ...work.order.filter((other) => other !== block)],
  };
}

export function fixPlate(work, target, plate) {
  const isSameBlock = holdsBlock(work, work.plates[plate].block);
  const inTheWay = [...work.slots.keys()].filter((index) => isSameBlock(work.slots[index]) || (index === target && !isEmpty(work.slots[index])));
  const cleared = inTheWay.reduce((now, index) => takeOut(now, index), work);
  const slots = replaced(cleared.slots, target, { state: 'fixed', plate });
  return { ...cleared, slots, glow: nextEmpty(slots, target) };
}

export function touchSlot(work, index) {
  const slot = work.slots[index];
  if (slot?.state !== 'open') return work;
  if (!isEmpty(slot)) return takeOut(work, index);
  return work.glow === index ? work : { ...work, glow: index };
}

export const undo = (work) => (work.trail.length > 0 ? takeOut(work, work.trail.at(-1)) : work);
