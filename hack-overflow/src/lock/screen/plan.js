import { make, makeButton } from './dom.js';

const MARK_NAMES = { right: 'Right', wrong: 'Your pick' };

function buildKey(doc, { id, text, meaning, mark, why }) {
  const words = mark ? why : meaning;
  const children = [make(doc, 'span', { text })];
  if (words) children.push(make(doc, 'span', { className: 'lock-why', text: words }));
  const key = makeButton(doc, id, { className: 'lock-key', children });
  if (mark) {
    key.disabled = true;
    key.dataset.state = mark;
    key.setAttribute('aria-label', `${MARK_NAMES[mark]}: ${text}. ${why}`);
  }
  return key;
}

export function paintPlan({ doc, body }, { step, cards }) {
  const shown = step === 'why' ? cards.filter(({ mark }) => mark) : cards;
  body.replaceChildren(make(doc, 'div', { className: 'lock-keys', children: shown.map((card) => buildKey(doc, card)) }));
}
