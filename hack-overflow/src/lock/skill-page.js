import { skillRows } from '../logic/skill-rows.js';
import { make, makeButton, mark } from './screen/dom.js';
import { buildFrame, setActions } from './screen/frame.js';
import { familyColour } from './screen/result.js';
const NOTES = [
'One column is one problem. Each bar in it is a star. A diamond is an echo.',
'SKILL counts your first solve of each problem. A room shows its pattern by its colour. Only an echo asks you to find it.',
'ALONE = 3 of your last 4 with all 3 stars, one of them an echo: right plan, every line yours, right at the first BREACH.',
'Not tested here: code from an empty page, your own tests, your explanation. This is not an interview rating.',
];
const problemUrl = (slug) => `https://leetcode.com/problems/${slug}/`;
function buildPin(doc, { stars, isEcho }) {
const pin = make(doc, 'span', { className: 'skill-pin', attrs: { 'data-stars': stars } });
pin.style.setProperty('--stars', stars);
mark(pin, 'data-echo', isEcho);
return pin;
}
function buildCells(doc, { name, state, sentence, tip, pins, next }) {
const looks = pins.map((pin) => buildPin(doc, pin));
const advice = tip ? [make(doc, 'span', { className: 'skill-tip', text: tip })] : [];
return [
make(doc, 'span', { className: 'skill-name', text: name }), make(doc, 'span', { className: 'skill-state', text: state }),
make(doc, 'span', { className: 'skill-pins', attrs: { 'aria-hidden': 'true' }, children: looks }),
make(doc, 'span', { className: 'skill-text', text: sentence }), ...advice,
make(doc, 'span', { className: 'skill-next', text: next.text })];
}
function buildRow(doc, row, index) {
const look = { className: 'skill-row', children: buildCells(doc, row) };
if (row.next.goal) return makeButton(doc, `goal-${index}`, look);
if (!row.next.slug) return make(doc, 'div', look);
return make(doc, 'a', { ...look, attrs: { href: problemUrl(row.next.slug), target: '_blank', rel: 'noopener' } });
}
function paint({ doc, body }, rows) {
const nodes = rows.map((row, index) => {
const node = buildRow(doc, row, index);
node.style.setProperty('--tint', familyColour(row.id));
return node;
});
const foot = make(doc, 'div', { className: 'skill-foot', children: NOTES.map((text) => make(doc, 'p', { text })) });
body.replaceChildren(make(doc, 'div', { className: 'skill-rows', children: nodes }), foot);
}
export function createSkillPage({ host, visit, calls }) {
const title = make(host.win.document, 'h2', { className: 'lock-name', text: 'SKILL' });
const parts = buildFrame(host, { name: 'Skill', middle: title });
const { problems, families } = host.content;
const rows = skillRows({ record: visit.record, problems, families });
parts.root.dataset.step = 'skill';
return {
root: parts.root,
enter() {
paint(parts, rows);
setActions(parts, []);
parts.tray.focus({ preventScroll: true });
calls.track('skill_open', {});
},
press(act) {
const goal = rows[Number(act.split('-')[1])]?.next.goal;
if (goal) calls.left(goal);
},
leave: () => calls.left(null),
stop() {},
};
}
