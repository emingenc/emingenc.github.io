import { make, makeButton, mark } from './dom.js';
import { widthsOf } from './widths.js';

const SPACES = 4;
const TAPPED = new Set(['yours', 'empty']);

function labelOf({ kind, number, text }) {
  return kind === 'empty' ? `Line ${number}, empty` : `Line ${number}, ${text.replace(/\s+/g, ' ')}, take it out`;
}

function buildRow(doc, line, { text, isFirst }) {
  const look = { className: 'lock-line', children: [make(doc, 'span', { text: text.trimStart() })] };
  if (!TAPPED.has(line.kind)) return make(doc, 'div', look);
  const attrs = isFirst ? { 'aria-label': labelOf(line) } : { tabindex: '-1', 'aria-hidden': 'true' };
  return makeButton(doc, line.id, { ...look, attrs });
}

function buildLine(doc, line, isFresh) {
  return (line.text ?? '').split('\n').map((text, row) => {
    const node = buildRow(doc, line, { text, isFirst: row === 0 });
    const lead = text.length - text.trimStart().length;
    node.dataset.kind = line.kind;
    node.style.setProperty('--depth', line.depth + lead / SPACES);
    mark(node, 'data-glows', line.glows);
    mark(node, 'data-fresh', isFresh);
    return node;
  });
}

function buildHead(doc, text) {
  const node = make(doc, 'div', { className: 'lock-line', attrs: { 'data-kind': 'head' }, children: [make(doc, 'span', { text })] });
  node.style.setProperty('--depth', 0);
  return node;
}

export function createProgram(doc, problem) {
  const node = make(doc, 'div', { className: 'lock-program', attrs: { role: 'group', 'aria-label': 'Program' } });
  let known = null;
  function show(build) {
    node.hidden = !build;
    if (!build) return;
    const { head, lines } = build;
    const isFresh = ({ id, text }) => Boolean(known && text && known.get(id) !== text);
    for (const [name, value] of Object.entries(widthsOf(problem, lines))) node.style.setProperty(name, value);
    node.replaceChildren(buildHead(doc, head), ...lines.flatMap((line) => buildLine(doc, line, isFresh(line))));
    node.querySelector('[data-glows]')?.scrollIntoView({ block: 'nearest' });
    known = new Map(lines.map(({ id, text }) => [id, text]));
  }
  return { node, show };
}
