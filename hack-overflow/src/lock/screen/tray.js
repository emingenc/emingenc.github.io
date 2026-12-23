import { failureRows, WORDS } from './words.js';
import { make, makeButton, mark } from './dom.js';

const HALF_ON_PC = 21;
const HALF_ON_PHONE = 17;

function widthName(texts) {
  const longest = Math.max(...texts.map((text) => text.length));
  if (longest > HALF_ON_PC || texts.some((text) => text.includes('\n'))) return 'always';
  return longest > HALF_ON_PHONE ? 'phone' : null;
}

function buildPlate(doc, { id, text, isStruck }) {
  const plate = makeButton(doc, id, { className: 'lock-plate', children: [make(doc, 'span', { text })] });
  mark(plate, 'data-struck', isStruck);
  plate.disabled = isStruck;
  return plate;
}

function buildBlock(doc, { plates }) {
  const attrs = { role: 'group', 'aria-label': 'Block' };
  const block = make(doc, 'div', { className: 'lock-block', attrs, children: plates.map((plate) => buildPlate(doc, plate)) });
  const width = widthName(plates.map(({ text }) => text));
  if (width) block.dataset.wide = width;
  return block;
}

function buildReport(doc, failure) {
  const rows = failureRows(failure).flatMap(([name, text]) => [make(doc, 'dt', { text: name }), make(doc, 'dd', { text })]);
  return make(doc, 'dl', { className: 'lock-detail', children: rows });
}

export function paintTray({ doc, body, fit }, { rung, build }) {
  const { failure, blocks } = build;
  const next = () => make(doc, 'p', { className: 'lock-say', text: fit(WORDS.next(rung, build)) });
  const nodes = failure ? [buildReport(doc, failure), next()] : [];
  body.replaceChildren(...nodes, make(doc, 'div', { className: 'lock-blocks', children: blocks.map((block) => buildBlock(doc, block)) }));
}
