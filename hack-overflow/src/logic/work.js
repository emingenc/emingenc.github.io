import { FAMILIES } from '../core/families.js';
import { help, isKeyOnly, strikeTried } from './help.js';
import { isOpen, platesOf, reasonOf, rightText, seatsOf, shuffled } from './plates.js';
import { EMPTY, isEmpty, isFull, isRight, nextEmpty, putPlate, textAt, touchSlot, undo } from './slots.js';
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
  return { ...work, picked: index, step: card.isGood ? 'build' : 'why', look: { ...work.look, plan: card.isGood } };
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
  build: { plate: putPlate, slot: touchSlot, undo, help, breach },
};

export function act(work, id) {
  const [name, index] = id.split('-');
  const run = ACTIONS[work.step]?.[name];
  return run ? run(work, Number(index)) : work;
}

function slipsOf(work) {
  const known = new Set(work.slips.map(({ text }) => text));
  const slips = work.slots.map((slot, index) => ({ text: textAt(work, index), why: reasonOf(work.problem, index, textAt(work, index)) }));
  return [...work.slips, ...slips.filter(({ text, why }) => why && !known.has(text))];
}

function afterFailure(work, { failure, passed, of }) {
  const left = isKeyOnly(work) ? strikeTried(work) : work;
  return { ...left, step: 'build', failure: { ...failure, passed, of }, failed: programOf(work), slips: slipsOf(work) };
}

export function settle(work, verdict) {
  if (work.step !== 'judging') return work;
  return verdict.failure ? afterFailure(work, verdict) : { ...work, step: 'solved' };
}

function withLines(work, texts) {
  const wanted = work.slots.map((slot, index) => (isEmpty(slot) ? texts[index] : null));
  return seatsOf(work.plates, wanted).reduce((now, { index, plate }) => putPlate({ ...now, glow: index }, plate), work);
}

function continued(work, { slots: texts, fixed, struck }) {
  const placed = withLines(work, texts);
  const slots = placed.slots.map((slot, index) => (fixed.includes(index) && isRight(placed, index) ? { ...slot, state: 'fixed' } : slot));
  const isNeeded = (text) => work.problem.slots.some((slot, index) => rightText(work.problem, index) === text);
  const isStruck = ({ text }) => struck.includes(text) && !isNeeded(text);
  return {
    ...placed, slots, struck: [...work.plates.keys()].filter((plate) => isStruck(work.plates[plate])),
    trail: placed.trail.filter((index) => slots[index].state === 'open'), glow: nextEmpty(slots, -1),
  };
}

export function startWork({ problem, look, open, random }) {
  const slots = problem.slots.map((slot, index) => (isOpen(problem, index, look.rung) ? EMPTY : { state: 'given', plate: null }));
  const cards = cardsOf(problem, random);
  const plates = platesOf(problem, look.rung, random);
  const work = {
    problem, look, step: look.plan === null ? 'plan' : 'build', picked: null, cards, plates,
    order: [...new Set(plates.map(({ block }) => block))], slots, struck: [], trail: [], glow: nextEmpty(slots, -1),
    failure: null, failed: null, slips: [],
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
