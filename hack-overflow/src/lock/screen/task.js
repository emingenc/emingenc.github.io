import { make, makeButton, mark } from './dom.js';
function buildFold(doc, { statement, isEcho }) {
const line = make(doc, 'span', { children: [make(doc, 'b', { text: isEcho ? 'ECHO' : 'TASK' }), ` ${statement}`] });
return makeButton(doc, 'task', { className: 'lock-fold', children: [line, make(doc, 'i')] });
}
function buildExample(doc, { args, result }) {
const pieces = args.map((text, index) => make(doc, 'span', { text: index < args.length - 1 ? `${text},` : text }));
const answer = make(doc, 'span', { children: [make(doc, 'b', { text: '→ ' }), result] });
return make(doc, 'p', { className: 'lock-example', children: [...pieces, answer] });
}
function buildStatement(doc, { statement, isEcho }) {
const name = isEcho ? [make(doc, 'b', { text: 'ECHO' }), ' '] : [];
return make(doc, 'p', { className: 'lock-statement', children: [...name, statement] });
}
export function createTask(doc, task) {
const fold = buildFold(doc, task);
const planLine = make(doc, 'p', { className: 'lock-size' });
const statement = buildStatement(doc, task);
const size = make(doc, 'p', { className: 'lock-size', text: `Up to ${task.size}` });
const node = make(doc, 'div', { className: 'lock-task', children: [fold, statement, buildExample(doc, task), size, planLine] });
function show({ plan, isOpen = false }) {
planLine.textContent = plan ? `Plan: ${plan}` : '';
planLine.hidden = !plan;
fold.setAttribute('aria-expanded', String(isOpen));
mark(node, 'data-open', isOpen);
}
return { node, show };
}
