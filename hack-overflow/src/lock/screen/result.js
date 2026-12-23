import { FAMILIES } from '../../core/families.js';
import { sectorColour } from '../../view/palette.js';
import { make, mark } from './dom.js';

export const familyColour = (familyId) => sectorColour(FAMILIES.findIndex(({ id }) => id === familyId));

export function buildStars({ doc, fit }, rows) {
  return make(doc, 'ul', { className: 'lock-stars', children: rows.map(({ name, isLit, words }, index) => {
    const children = [make(doc, 'b', { text: name })];
    if (!isLit) children.push(make(doc, 'span', { text: fit(words) }));
    const row = make(doc, 'li', { className: 'lock-star', children });
    mark(row, 'data-on', isLit);
    row.style.setProperty('--order', index);
    return row;
  }) });
}

export function buildFacts(doc, facts) {
  const lines = facts.map(([name, text]) => make(doc, 'p', { children: [make(doc, 'strong', { text: `${name}: ` }), text] }));
  return make(doc, 'div', { className: 'lock-facts', children: lines });
}

export function buildTitle(doc, { number, name }) {
  return make(doc, 'h2', { className: 'lock-title', text: `${number}. ${name}` });
}

function buildFamily(doc, { familyId, family }) {
  const node = make(doc, 'p', { className: 'lock-family', text: family });
  node.style.setProperty('--tint', familyColour(familyId));
  return node;
}

function buildSlip(doc, { text, why }) {
  return make(doc, 'div', { className: 'lock-tried', children: [make(doc, 'code', { text }), make(doc, 'span', { text: why })] });
}

export function paintResult(parts, { result }) {
  const { doc, body } = parts;
  const { stars, slips, time, space, invariant } = result;
  body.replaceChildren(
    buildTitle(doc, result), buildFamily(doc, result), buildStars(parts, stars), ...slips.map((slip) => buildSlip(doc, slip)),
    buildFacts(doc, [['Time', time], ['Space', space], ['Why it works', invariant]]));
}
