import { make, makeButton } from './dom.js';
const MARKS = {
right: ['RIGHT', 'right'], wrong: ['YOUR PICK', 'wrong'], built: ['THIS PROGRAM', 'right'], works: ['YOUR PICK', 'right'],
};
function buildKey(doc, { id, text, meaning, mark, why }) {
const words = mark ? why : meaning;
const children = [make(doc, 'span', { text })];
const [said, state] = MARKS[mark] ?? [];
if (mark) children.unshift(make(doc, 'b', { className: 'lock-mark', text: said }));
if (words) children.push(make(doc, 'span', { className: 'lock-why', text: words }));
const key = makeButton(doc, id, { className: 'lock-key', children });
if (mark) {
key.disabled = true;
key.dataset.state = state;
}
return key;
}
export function paintPlan({ doc, body }, { step, cards }) {
const shown = step === 'why' ? cards.filter(({ mark }) => mark) : cards;
body.replaceChildren(make(doc, 'div', { className: 'lock-keys', children: shown.map((card) => buildKey(doc, card)) }));
}
