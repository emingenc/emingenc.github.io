import { openRooms } from '../core/levels.js';
import { countStars, starsOf } from '../core/skill.js';
const ALL_STARS = 3;
const ALONE_WINDOW = 4;
const ALONE_NEEDS = 3;
const WEAK_WINDOW = 7;
const CODE_PART = 'THE CODE';
const SIGNS = {
hash: 'Look for: was this value here before, or how often?',
'two-pointers': 'Look for: a sorted list, or two ends that move in.',
stack: 'Look for: the newest open thing is settled first.',
'binary-search': 'Look for: one look lets you drop half.',
window: 'Look for: the longest or shortest part side by side.',
};
const PRACTISE = 'Practise first: open a solved lock again. It gives no line.';
const count = (items, test) => items.filter(test).length;
const isSolved = (record, id) => Object.hasOwn(record.locks, id);
const hasAll = (look) => countStars(look) === ALL_STARS;
function looksOf({ locks, echoes }, record) {
const found = [...locks, ...echoes].map((id) => ({ ...record.looks[id], isEcho: echoes.includes(id) }));
return found.filter(({ n }) => n > 0).sort((one, two) => one.n - two.n);
}
function weakWords(looks, { familyId, again }) {
const last = looks.slice(-WEAK_WINDOW);
const most = last.length / 2;
const plan = count(last, (look) => !starsOf(look).plan);
const isPlan = plan > most;
const isCode = count(last, (look) => !starsOf(look).breach) > most;
if (!isPlan && !isCode) return null;
const parts = [...(isPlan ? [['a wrong plan first', plan]] : []), ...(isCode ? codeMisses(last) : [])];
const said = parts.filter(([, misses]) => misses > 0).map(([words, misses]) => `${words} in ${misses}`);
const sentence = `Of your last ${last.length}: ${said.join(', ')}.`;
return { state: `WEAK: ${weakPart(isPlan, isCode)}`, sentence, tip: isPlan ? SIGNS[familyId] : again && PRACTISE };
}
const codeMisses = (last) => [
['a BREACH failed', count(last, ({ tries }) => tries > 1)], ['HELP', count(last, ({ help }) => help > 0)]];
function weakPart(isPlan, isCode) {
if (isPlan && isCode) return 'PLAN AND CODE';
return isPlan ? 'THE PLAN' : CODE_PART;
}
function echoNote(looks, strong) {
if (!looks.some(({ isEcho }) => isEcho)) return ' No echo yet.';
return strong >= ALONE_NEEDS ? ' No echo among them.' : '';
}
function strengthWords(looks, family) {
const last = looks.slice(-ALONE_WINDOW);
const strong = last.filter(hasAll);
const echoes = count(strong, ({ isEcho }) => isEcho);
const words = `${strong.length} of your last ${last.length} with 3 stars`;
if (strong.length >= ALONE_NEEDS && echoes > 0) {
return { state: 'ALONE', sentence: `${words}, ${echoes === 1 ? 'one of them an echo' : `${echoes} of them echoes`}.` };
}
return weakWords(looks, family) ?? { state: 'GROWING', sentence: `${words}.${echoNote(looks, strong.length)}` };
}
function stateWords(looks, { familyId, again, opened }) {
if (looks.length > 1) return strengthWords(looks, { familyId, again });
if (looks.length === 1) return { state: 'STARTED', sentence: 'One problem. Too early to say.' };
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
const again = () => againStep(family, world);
const first = state === `WEAK: ${CODE_PART}` && again();
if (first) return first;
const room = roomStep(family, world);
if (state === 'NOT SEEN') return room || stepTo('Its rooms open later.', null);
return room || echoStep(world.record) || again() || outsideStep(family);
}
export function skillRows(world) {
return world.families.map((family) => {
const looks = looksOf(family, world.record);
const opened = count(family.locks, (id) => isSolved(world.record, id));
const again = againStep(family, world);
const words = { tip: null, ...stateWords(looks, { familyId: family.id, again, opened }) };
const pins = looks.map((look) => ({ stars: countStars(look), isEcho: look.isEcho }));
return { id: family.id, name: family.name, ...words, pins, next: nextStep(words.state, family, world) };
});
}
