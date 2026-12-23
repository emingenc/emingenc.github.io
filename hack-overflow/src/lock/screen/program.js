import { make, makeButton, mark } from './dom.js';
import { widthsOf } from './widths.js';
const SPACES = 4;
const BEAT_MS = 25;
const GROW_MS = 310;
const TAPPED = new Set(['yours', 'empty']);
function labelOf({ kind, number, text }) {
return kind === 'empty' ? `Line ${number}, empty` : `Line ${number}, ${text.replace(/\s+/g, ' ')}, take it out`;
}
function buildRow(doc, line, { text, isFirst }) {
const children = [make(doc, 'span', { text: text.trimStart() })];
if (line.kind === 'help' && isFirst) children.push(make(doc, 'b', { className: 'lock-tag', text: 'HELP' }));
const look = { className: 'lock-line', children };
if (!TAPPED.has(line.kind)) return make(doc, 'div', look);
const attrs = isFirst ? { 'aria-label': labelOf(line) } : { tabindex: '-1', 'aria-hidden': 'true' };
return makeButton(doc, line.id, { ...look, attrs });
}
function buildLine(doc, line, isFresh) {
return (line.text ?? '').split('\n').map((text, row) => {
const node = buildRow(doc, line, { text, isFirst: row === 0 });
const lead = text.length - text.trimStart().length;
Object.assign(node.dataset, { kind: line.kind, code: line.id });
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
const rows = lines.flatMap((line) => buildLine(doc, line, isFresh(line)));
rows.forEach((row, order) => row.style.setProperty('--order', order));
node.style.setProperty('--beat', `${Math.min(BEAT_MS, Math.floor(GROW_MS / rows.length))}ms`);
node.replaceChildren(buildHead(doc, head), ...rows);
node.querySelector('[data-glows]')?.scrollIntoView({ block: 'nearest' });
known = new Map(lines.map(({ id, text }) => [id, text]));
}
return { node, show };
}
