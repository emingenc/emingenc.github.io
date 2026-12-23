import { RUNG } from '../core/skill.js';
const lookAlikes = (problem, index) => problem.slots[index].slice(2);
export const rightText = (problem, index) => problem.slots[index][1];
export const reasonOf = (problem, index, text) => lookAlikes(problem, index).find(([alike]) => alike === text)?.[1];
export function isOpen(problem, index, rung) {
if (rung === RUNG.allLines) return true;
return rung === RUNG.hardLines ? lookAlikes(problem, index).length > 0 : index === problem.key_slot;
}
export function shuffled(items, random) {
return items.map((item) => ({ item, place: random() })).sort((one, two) => one.place - two.place).map(({ item }) => item);
}
const SHORT = 18;
function sizeOf(problem, index) {
if (lookAlikes(problem, index).length > 0) return 2;
return rightText(problem, index).length > SHORT ? 1 : 0;
}
export function platesOf(problem, rung, random) {
const open = [...problem.slots.keys()].filter((index) => isOpen(problem, index, rung));
const inTray = shuffled(open, random).sort((one, two) => sizeOf(problem, one) - sizeOf(problem, two));
return inTray.flatMap((index, block) => {
const texts = [rightText(problem, index), ...lookAlikes(problem, index).map(([text]) => text)];
return shuffled(texts, random).map((text) => ({ text, block }));
});
}
function takeBlock(search, index) {
const { plates, texts, seats, tried } = search;
return plates.some(({ text, block }, plate) => {
if (text !== texts[index] || tried.has(block)) return false;
tried.add(block);
if (seats.has(block) && !takeBlock(search, seats.get(block).index)) return false;
seats.set(block, { index, plate });
return true;
});
}
export function seatsOf(plates, texts) {
const seats = new Map();
texts.forEach((text, index) => takeBlock({ plates, texts, seats, tried: new Set() }, index));
return [...seats.values()].sort((one, two) => one.index - two.index);
}
