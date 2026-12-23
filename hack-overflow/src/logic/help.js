import { countStars } from '../core/skill.js';
import { rightText } from './plates.js';
import { fixPlate, isEmpty, isRight, seatOf, takeOut } from './slots.js';
const keyOf = (work) => work.problem.key_slot;
const platesWhere = (work, test) => [...work.plates.keys()].filter(test);
function firstWrong(work) {
return work.slots.findIndex(({ state }, index) => state === 'open' && index !== keyOf(work) && !isRight(work, index));
}
function plateFor(work, text) {
const isAtHome = (block) => work.slots.some(({ plate }, index) => work.plates[plate]?.block === block && isRight(work, index));
return work.plates.findIndex((plate) => plate.text === text && !isAtHome(plate.block));
}
const emptied = (work, index) => (isEmpty(work.slots[index]) ? work : takeOut(work, index));
function rivalsOf(work) {
const chosen = work.slots[keyOf(work)].plate;
const free = emptied(work, keyOf(work));
const right = rightText(work.problem, keyOf(work));
const rivals = platesWhere(free, (plate) => {
const { text, block } = free.plates[plate];
return text !== right && seatOf(free, block) < 0 && !free.struck.includes(plate);
});
return rivals.includes(chosen) ? [chosen, ...rivals.filter((plate) => plate !== chosen)] : rivals;
}
function strike(work, plate) {
const free = emptied(work, keyOf(work));
return { ...free, struck: [...free.struck, plate] };
}
export const canHelp = (work) => firstWrong(work) >= 0 || rivalsOf(work).length > 1;
export function help(work) {
if (!canHelp(work)) return work;
const wrong = firstWrong(work);
const helped = wrong < 0 ? strike(work, rivalsOf(work)[0]) : fixPlate(work, wrong, plateFor(work, rightText(work.problem, wrong)));
return { ...helped, helped: wrong < 0 ? 'struck' : 'placed', look: { ...work.look, help: work.look.help + 1 } };
}
export function helpPrice(look) {
const best = (help) => countStars({ ...look, tries: look.tries + 1, help });
return best(look.help) - best(look.help + 1);
}
export const isKeyOnly = (work) => work.slots.every(({ state }, index) => state !== 'open' || index === keyOf(work));
export const strikeTried = (work) => strike(work, work.slots[keyOf(work)].plate);
