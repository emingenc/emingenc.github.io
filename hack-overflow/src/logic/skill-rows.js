import { openRooms } from '../core/levels.js';
import { countStars, starsOf } from '../core/skill.js';

const ALL_STARS = 3;
const ALONE_WINDOW = 4;
const ALONE_NEEDS = 3;
const WEAK_WINDOW = 7;

const count = (items, test) => items.filter(test).length;
const isSolved = (record, id) => Object.hasOwn(record.locks, id);
const hasAll = (look) => countStars(look) === ALL_STARS;

function looksOf({ locks, echoes }, record) {
  const found = [...locks, ...echoes].map((id) => ({ ...record.looks[id], isEcho: echoes.includes(id) }));
  return found.filter(({ n }) => n > 0).sort((one, two) => one.n - two.n);
}

function weakWords(looks) {
  const last = looks.slice(-WEAK_WINDOW);
  const plan = count(last, (look) => !starsOf(look).plan);
  const code = count(last, (look) => !starsOf(look).breach);
  const parts = [
    { part: 'THE PLAN', misses: plan, words: `Wrong plan first in ${plan} of your last ${last.length}.` },
    { part: 'THE CODE', misses: code, words: `Not right at the first BREACH in ${code} of your last ${last.length}.` },
  ].filter(({ misses }) => misses > last.length / 2);
  if (parts.length === 0) return null;
  const part = parts.length > 1 ? 'PLAN AND CODE' : parts[0].part;
  return { state: `WEAK: ${part}`, sentence: parts.map(({ words }) => words).join(' ') };
}

function strengthWords(looks) {
  const last = looks.slice(-ALONE_WINDOW);
  const strong = last.filter(hasAll);
  const echoes = count(strong, ({ isEcho }) => isEcho);
  const words = `${strong.length} of your last ${last.length} with 3 stars`;
  if (strong.length >= ALONE_NEEDS && echoes > 0) {
    return { state: 'ALONE', sentence: `${words}, ${echoes === 1 ? 'one of them an echo' : `${echoes} of them echoes`}.` };
  }
  const isUntested = !looks.some(({ isEcho }) => isEcho);
  return weakWords(looks) ?? { state: 'GROWING', sentence: `${words}.${isUntested ? ' No echo yet.' : ''}` };
}

function stateWords(looks, opened) {
  if (looks.length > 1) return strengthWords(looks);
  if (looks.length === 1) return { state: 'GROWING', sentence: 'One problem. Too early to say.' };
  if (opened === 0) return { state: 'NOT SEEN', sentence: 'No problem seen yet.' };
  return { state: 'OPENED', sentence: `${opened} opened in the old version. That shows no skill yet.` };
}

const stepTo = (text, goal) => ({ text, goal, slug: null });

function roomStep({ locks }, { record }) {
  const open = openRooms(Object.keys(record.locks));
  const id = locks.find((lock) => open.includes(lock) && !isSolved(record, lock));
  const place = locks.some((lock) => isSolved(record, lock)) ? 'next' : 'first';
  return id && stepTo(`Open the ${place} room.`, { kind: 'room', id });
}

const echoStep = (record) => record.echo && stepTo('Take the echo.', { kind: 'echo' });

function againStep({ locks }, { record, problems }) {
  const solved = locks.filter((id) => isSolved(record, id)).map((id) => ({ id, stars: countStars(record.locks[id].best) }));
  const [least] = solved.sort((one, two) => one.stars - two.stars);
  if (!least || least.stars === ALL_STARS) return null;
  return stepTo(`Open ${problems[least.id].number} again: ${least.stars} of 3 stars.`, { kind: 'room', id: least.id });
}

function outsideStep({ next: [{ number, title, slug }] }) {
  return { text: `LeetCode ${number}. ${title}`, goal: null, slug };
}

function nextStep(state, family, world) {
  if (state === 'ALONE') return outsideStep(family);
  const room = roomStep(family, world);
  if (state === 'NOT SEEN') return room || stepTo('Its rooms open later.', null);
  return room || echoStep(world.record) || againStep(family, world) || outsideStep(family);
}

export function skillRows(world) {
  return world.families.map((family) => {
    const looks = looksOf(family, world.record);
    const words = stateWords(looks, count(family.locks, (id) => isSolved(world.record, id)));
    const pins = looks.map((look) => ({ stars: countStars(look), isEcho: look.isEcho }));
    return { id: family.id, name: family.name, ...words, pins, next: nextStep(words.state, family, world) };
  });
}
