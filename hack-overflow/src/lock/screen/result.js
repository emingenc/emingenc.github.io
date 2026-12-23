import { MAX_STARS_PER_LOCK } from '../../logic/index.js';
import { make, makeButton } from './dom.js';
import { starWords } from './words.js';

function starsOf(doc, stars) {
  const marks = Array.from({ length: MAX_STARS_PER_LOCK }, (_, index) => make(doc, 'span', {
    className: 'lock-star',
    attrs: { 'data-on': String(index < stars) },
  }));
  return make(doc, 'div', {
    className: 'lock-stars',
    attrs: {
      'data-role': 'stars',
      'data-stars': String(stars),
      role: 'img',
      'aria-label': `${stars} of ${MAX_STARS_PER_LOCK} stars`,
    },
    children: marks,
  });
}

export function resultCard(doc, lock) {
  const button = makeButton(doc, 'open-board', { className: 'lock-action lock-action-submit', text: 'OPEN THE MAP' });
  const card = make(doc, 'div', {
    className: 'lock-card',
    children: [
      make(doc, 'h2', { className: 'lock-card-title', text: `${lock.number}. ${lock.name}` }),
      starsOf(doc, lock.stars),
      make(doc, 'p', { className: 'lock-why', text: starWords(lock.stars) }),
      make(doc, 'p', { className: 'lock-cost', text: `Time ${lock.time}` }),
      make(doc, 'p', { className: 'lock-cost', text: `Space ${lock.space}` }),
      make(doc, 'p', { className: 'lock-invariant', text: lock.invariant }),
      button,
    ],
  });
  const node = make(doc, 'div', { className: 'lock-result', attrs: { 'data-role': 'result' }, children: [card] });
  return { node, button };
}
