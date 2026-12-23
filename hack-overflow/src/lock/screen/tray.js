import { blockName, failureRows, WORDS } from './words.js';
import { make, makeButton, mark } from './dom.js';
const lettersOf = (plates) => Math.max(...plates.flatMap(({ text }) => text.split('\n')).map((row) => row.length));
function buildPlate(doc, { id, text, isStruck, isPlaced, why }, isLocked) {
const children = [make(doc, 'span', { text })];
if (why) children.push(make(doc, 'span', { className: 'lock-why', text: why }));
const plate = makeButton(doc, id, { className: 'lock-plate', attrs: { 'aria-pressed': String(isPlaced) }, children });
plate.dataset.code = id;
mark(plate, 'data-struck', isStruck);
plate.disabled = isStruck || isLocked;
return plate;
}
function buildBlock(doc, block, name) {
const { id, state, plates } = block;
const children = plates.map((plate) => buildPlate(doc, plate, state === 'locked'));
const attrs = { role: 'group', 'aria-label': name, 'data-block': id, 'data-state': state };
const node = make(doc, 'div', { className: 'lock-block', attrs, children });
node.style.setProperty('--letters', lettersOf(plates));
mark(node, 'data-single', plates.length === 1);
return node;
}
function buildReport(doc, failure) {
const rows = failureRows(failure).flatMap(([name, text]) => [make(doc, 'dt', { text: name }), make(doc, 'dd', { text })]);
return make(doc, 'dl', { className: 'lock-detail', children: rows });
}
function buildFailure({ doc, fit }, { rung, build }) {
const { failure } = build;
if (!failure) return [];
const report = buildReport(doc, failure);
return failure.isOld ? [report] : [report, make(doc, 'p', { className: 'lock-say', text: fit(WORDS.next(rung, build)) })];
}
export function paintTray(parts, view) {
const { doc, body } = parts;
const blocks = view.build.blocks.map((block, index, all) => buildBlock(doc, block, blockName(block, `${index + 1} of ${all.length}`)));
body.replaceChildren(...buildFailure(parts, view), make(doc, 'div', { className: 'lock-blocks', children: blocks }));
}
