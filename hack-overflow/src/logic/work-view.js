import { FAMILIES } from '../core/families.js';
import { RUNG } from '../core/skill.js';
import { pyRepr } from '../py/repr.js';
import { canHelp } from './help.js';
import { rightText } from './plates.js';
import { isInTray, textAt } from './slots.js';
import { solveStars } from './star-rows.js';

const MOST_SLIPS = 2;
const NOT_SEEN = { mark: null, why: null };
const LINE_KINDS = { given: 'given', fixed: 'help' };

function markOf(work, index) {
  const { isBuilt, why } = work.cards[index];
  if (work.step === 'plan') return NOT_SEEN;
  if (index === work.picked) return { mark: work.look.plan ? 'right' : 'wrong', why };
  return isBuilt ? { mark: 'right', why } : NOT_SEEN;
}

function planOf({ look, cards, problem }) {
  if (look.rung === RUNG.oneLine) return null;
  const { text, why } = cards.find(({ isBuilt }) => isBuilt);
  return problem.patterns ? `${text}: ${why}` : text;
}

function taskOf(work) {
  const { statement, size, params, examples: [[args, result]] } = work.problem;
  return {
    statement, size, args: params.map((name, index) => `${name} = ${pyRepr(args[index])}`), result: pyRepr(result),
    plan: work.step === 'plan' || work.step === 'why' ? null : planOf(work),
  };
}

function linesOf(work) {
  let number = 1;
  return work.slots.map(({ state }, index) => {
    const text = state === 'given' ? rightText(work.problem, index) : textAt(work, index);
    const [depth] = work.problem.slots[index];
    const kind = LINE_KINDS[state] ?? (text === null ? 'empty' : 'yours');
    const line = { id: `slot-${index}`, number, depth, text, kind, glows: index === work.glow };
    number += text === null ? 1 : text.split('\n').length;
    return line;
  });
}

function blockOf(work, block) {
  const mine = [...work.plates.keys()].filter((plate) => work.plates[plate].block === block);
  const plates = mine.map((plate) => ({ id: `plate-${plate}`, text: work.plates[plate].text, isStruck: work.struck.includes(plate) }));
  return { id: `block-${block}`, plates };
}

function buildOf(work, canBreach) {
  const isBuild = work.step === 'build';
  return {
    head: `def solve(${work.problem.params.join(', ')}):`, lines: linesOf(work),
    blocks: work.order.filter((block) => isInTray(work, block)).map((block) => blockOf(work, block)),
    can: { undo: isBuild && work.trail.length > 0, help: isBuild && canHelp(work), breach: isBuild && canBreach },
    failure: work.failure,
  };
}

function resultOf({ problem, look, slots, slips }) {
  const { number, name, time, space, invariant } = problem;
  const family = FAMILIES.find(({ id }) => id === problem.family);
  const given = slots.filter(({ state }) => state === 'given').length;
  return {
    number, name, familyId: family.id, family: family.name, time, space, invariant,
    stars: solveStars(look, given), slips: slips.slice(0, MOST_SLIPS),
  };
}

export function shownWork(work, canBreach) {
  const isPlanning = work.step === 'plan' || work.step === 'why';
  return {
    step: work.step, isEcho: Boolean(work.problem.patterns), rung: work.look.rung, task: taskOf(work),
    cards: work.cards.map(({ text, meaning }, index) => ({ id: `card-${index}`, text, meaning, ...markOf(work, index) })),
    build: isPlanning ? null : buildOf(work, canBreach),
    result: work.step === 'solved' ? resultOf(work) : null,
  };
}
