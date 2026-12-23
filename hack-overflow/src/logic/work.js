import { FAMILIES } from '../core/families.js';
import { help, isKeyOnly, strikeTried } from './help.js';
import { isOpen, platesOf, reasonOf, rightText, seatsOf, shuffled } from './plates.js';
import { EMPTY, isEmpty, isFull, isRight, nextEmpty, putPlate, textAt, touchPlate, touchSlot, undo } from './slots.js';
import { shownWork } from './work-view.js';
const TAB = '    ';
function patternCard([id, isGood, why], problem) {
const { name, meaning } = FAMILIES.find((family) => family.id === id);
return { text: name, meaning, isGood, why, isBuilt: id === problem.family };
}
function cardsOf(problem, random) {
if (problem.patterns) return problem.patterns.map((pattern) => patternCard(pattern, problem));
const cards = problem.plans.map(([kind, text, why]) => (
{ text, meaning: null, isGood: kind === 'works', why, isBuilt: kind === 'works' }));
return shuffled(cards, random);
}
function pickCard(work, index) {
const card = work.cards[index];
if (!card) return work;
return { ...work, picked: index, step: card.isBuilt ? 'build' : 'why', look: { ...work.look, plan: card.isGood } };
}
export function programOf(work) {
const lines = work.problem.slots.flatMap(([indent, right], index) => {
const text = work.slots[index].state === 'given' ? right : textAt(work, index);
return text === null ? [] : text.split('\n').map((line) => TAB.repeat(indent) + line);
});
return [`def solve(${work.problem.params.join(', ')}):`, ...lines, ''].join('\n');
}
const canBreach = (work) => isFull(work) && programOf(work) !== work.failed;
function breach(work) {
if (!canBreach(work)) return work;
return { ...work, step: 'judging', failure: null, look: { ...work.look, tries: work.look.tries + 1 } };
}
const ACTIONS = {
plan: { card: pickCard },
why: { build: (work) => ({ ...work, step: 'build' }) },
build: { plate: touchPlate, slot: touchSlot, undo, help, breach },
};
function withOldReport(before, after) {
if (!after.failure || after.slots === before.slots) return after;
return { ...after, failure: { ...after.failure, isOld: programOf(after) !== after.failed } };
}
export function act(work, id) {
const [name, index] = id.split('-');
const run = ACTIONS[work.step]?.[name];
const after = run ? run(work, Number(index)) : work;
return after === work ? work : { ...withOldReport(work, after), helped: name === 'help' ? after.helped : null };
}
function slipsOf(work) {
const known = new Set(work.slips.map(({ text }) => text));
const slips = work.slots.map((slot, index) => ({ text: textAt(work, index), why: reasonOf(work.problem, index, textAt(work, index)) }));
return [...work.slips, ...slips.filter(({ text, why }) => why && !known.has(text))];
}
function hasRightLines(work) {
const rights = work.slots.map((slot, index) => rightText(work.problem, index));
const texts = rights.map((right, index) => textAt(work, index) ?? right);
return String(texts.sort()) === String(rights.sort());
}
function afterFailure(work, { failure, passed, of }) {
const left = isKeyOnly(work) ? strikeTried(work) : work;
return {
...left, step: 'build', failure: { ...failure, passed, of, isOld: false }, failed: programOf(work),
slips: slipsOf(work), wasOrderWrong: work.wasOrderWrong || hasRightLines(work),
};
}
export function settle(work, verdict) {
if (work.step !== 'judging') return work;
return verdict.failure ? afterFailure(work, verdict) : { ...work, step: 'solved' };
}
function withLines(work, texts) {
const wanted = work.slots.map((slot, index) => (isEmpty(slot) ? texts[index] : null));
return seatsOf(work.plates, wanted).reduce((now, { index, plate }) => putPlate({ ...now, glow: index }, plate), work);
}
function struckAgain(work, texts) {
const isAwaited = (text) => work.slots.some(({ state }, index) => (
state === 'open' && !isRight(work, index) && rightText(work.problem, index) === text));
const isPlaced = (plate) => work.slots.some((slot) => slot.plate === plate);
const isStruck = ({ text }, plate) => texts.includes(text) && !isAwaited(text) && !isPlaced(plate);
return [...work.plates.keys()].filter((plate) => isStruck(work.plates[plate], plate));
}
function continued(work, { slots: texts, fixed, struck }) {
const placed = withLines(work, texts);
const slots = placed.slots.map((slot, index) => (fixed.includes(index) && isRight(placed, index) ? { ...slot, state: 'fixed' } : slot));
return {
...placed, slots, struck: struckAgain(placed, struck),
trail: placed.trail.filter((index) => slots[index].state === 'open'), glow: nextEmpty(slots, -1),
};
}
export function startWork({ problem, look, open, random }) {
const slots = problem.slots.map((slot, index) => (isOpen(problem, index, look.rung) ? EMPTY : { state: 'given', plate: null }));
const cards = cardsOf(problem, random);
const work = {
problem, look, step: look.plan === null ? 'plan' : 'build', picked: null, cards, plates: platesOf(problem, look.rung, random),
slots, struck: [], trail: [], glow: nextEmpty(slots, -1), helped: null, failure: null, failed: null, slips: [], wasOrderWrong: false,
};
return open ? continued(work, open) : work;
}
export function savedOf(work) {
const slots = [...work.slots.keys()];
const open = {
slots: slots.map((index) => textAt(work, index)),
fixed: slots.filter((index) => work.slots[index].state === 'fixed'),
struck: work.struck.map((plate) => work.plates[plate].text),
};
return { look: work.look, open };
}
export const viewOf = (work) => shownWork(work, canBreach(work));
