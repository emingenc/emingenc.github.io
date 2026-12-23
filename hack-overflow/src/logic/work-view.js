import { FAMILIES } from '../core/families.js';
import { RUNG } from '../core/skill.js';
import { pyRepr } from '../py/repr.js';
import { canHelp, helpPrice } from './help.js';
import { reasonOf, rightText } from './plates.js';
import { seatOf, textAt } from './slots.js';
import { solveStars } from './star-rows.js';
const MOST_SLIPS = 2;
const NOT_SEEN = { mark: null, why: null };
const LINE_KINDS = { given: 'given', fixed: 'help' };
const BLOCK_STATES = { open: 'used', fixed: 'locked' };
function markOf({ step, cards, picked, look }, index) {
const { isBuilt, why } = cards[index];
if (step !== 'why' || !(isBuilt || index === picked)) return NOT_SEEN;
const [ofProgram, ofPick] = look.plan ? ['built', 'works'] : ['right', 'wrong'];
return { mark: isBuilt ? ofProgram : ofPick, why };
}
function planOf({ look, cards, problem }) {
if (look.rung === RUNG.oneLine) return null;
const { text, why } = cards.find(({ isBuilt }) => isBuilt);
return problem.patterns ? `${text}: ${why}` : text;
}
const isEchoOf = ({ problem }) => Boolean(problem.patterns);
function taskOf(work) {
const { statement, size, params, examples: [[args, result]] } = work.problem;
return {
isEcho: isEchoOf(work), statement, size, args: params.map((name, index) => `${name} = ${pyRepr(args[index])}`), result: pyRepr(result),
plan: work.step === 'plan' || work.step === 'why' ? null : planOf(work),
};
}
function linesOf(work) {
let number = 1;
return work.slots.map(({ state, plate }, index) => {
const text = state === 'given' ? rightText(work.problem, index) : textAt(work, index);
const [depth] = work.problem.slots[index];
const kind = LINE_KINDS[state] ?? (text === null ? 'empty' : 'yours');
const line = { id: `slot-${index}`, plate: plate === null ? null : `plate-${plate}`, number, depth, text, kind, glows: index === work.glow };
number += text === null ? 1 : text.split('\n').length;
return line;
});
}
function plateOf(work, plate) {
const { text } = work.plates[plate];
const isStruck = work.struck.includes(plate);
const isPlaced = work.slots.some((slot) => slot.plate === plate);
return { id: `plate-${plate}`, text, isStruck, isPlaced, why: isStruck ? reasonOf(work.problem, work.problem.key_slot, text) : null };
}
function blockOf(work, block) {
const mine = [...work.plates.keys()].filter((plate) => work.plates[plate].block === block);
const state = BLOCK_STATES[work.slots[seatOf(work, block)]?.state] ?? 'free';
return { id: `block-${block}`, state, plates: mine.map((plate) => plateOf(work, plate)) };
}
function buildOf(work, canBreach) {
const isBuild = work.step === 'build';
const isHelp = isBuild && canHelp(work);
const blocks = [...new Set(work.plates.map(({ block }) => block))];
return {
head: `def solve(${work.problem.params.join(', ')}):`, lines: linesOf(work),
blocks: blocks.map((block) => blockOf(work, block)),
can: { undo: isBuild && work.trail.length > 0, help: isHelp, breach: isBuild && canBreach },
helpPrice: isHelp ? helpPrice(work.look) : 0, helped: work.helped, failure: work.failure,
};
}
function resultOf({ problem, look, slots, slips, wasOrderWrong }) {
const { number, name, time, space, invariant } = problem;
const family = FAMILIES.find(({ id }) => id === problem.family);
const given = slots.flatMap(({ state }, index) => (state === 'given' ? rightText(problem, index).split('\n') : [])).length;
return {
number, name, familyId: family.id, family: family.name, time, space, invariant,
stars: solveStars(look, given), slips: slips.slice(0, MOST_SLIPS), wasOrderWrong,
};
}
export function shownWork(work, canBreach) {
const isPlanning = work.step === 'plan' || work.step === 'why';
return {
step: work.step, isEcho: isEchoOf(work), rung: work.look.rung, isPickRight: work.look.plan, task: taskOf(work),
cards: work.cards.map(({ text, meaning }, index) => ({ id: `card-${index}`, text, meaning, ...markOf(work, index) })),
build: isPlanning ? null : buildOf(work, canBreach),
result: work.step === 'solved' ? resultOf(work) : null,
};
}
