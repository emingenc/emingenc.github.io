import { FAMILIES } from '../../core/families.js';
import { sectorColour } from '../../view/palette.js';
import { make, mark } from './dom.js';
import { WORDS } from './words.js';
export const familyColour = (familyId) => sectorColour(FAMILIES.findIndex(({ id }) => id === familyId));
const SAID = { won: 'won', missed: 'missed', later: 'open' };
function buildStar({ doc, fit }, { name, state, words }, order) {
const said = make(doc, 'i', { className: 'lock-star-state', text: `, ${SAID[state]}` });
const children = [make(doc, 'b', { children: [name, said] })];
if (words) children.push(make(doc, 'span', { text: fit(words) }));
const row = make(doc, 'li', { className: 'lock-star', children });
mark(row, 'data-on', state === 'won');
mark(row, 'data-later', state === 'later');
row.style.setProperty('--order', order);
return row;
}
export function buildStars(parts, rows) {
return make(parts.doc, 'ul', { className: 'lock-stars', children: rows.map((row, order) => buildStar(parts, row, order)) });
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
const line = text ? [make(doc, 'code', { text })] : [];
return make(doc, 'div', { className: 'lock-tried', children: [...line, make(doc, 'span', { text: why })] });
}
const slipsOf = ({ slips, wasOrderWrong }) => (wasOrderWrong ? [...slips, { why: WORDS.order }] : slips);
export function paintResult(parts, { result }) {
const { doc, body } = parts;
const { stars, time, space, invariant } = result;
body.replaceChildren(
buildTitle(doc, result), buildFamily(doc, result), buildStars(parts, stars), ...slipsOf(result).map((slip) => buildSlip(doc, slip)),
buildFacts(doc, [['Time', time], ['Space', space], ['Why it works', invariant]]));
}
