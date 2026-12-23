import { make, mark } from './dom.js';
const BIGGEST = 2.2;
const MARGIN = 14;
const HEIGHT_SHARE = 0.42;
function pinState(index, { state, passed }) {
if (index < passed) return 'passed';
return state === 'jammed' && index === passed ? 'jammed' : 'idle';
}
function wayToMiddle(page, box) {
return {
'--across': `${page.left + page.width / 2 - box.left - box.width / 2}px`,
'--down': `${page.top + page.height * HEIGHT_SHARE - box.top - box.height / 2}px`,
'--big': Math.min(BIGGEST, (page.width - 2 * MARGIN) / box.width),
};
}
export function createPadlock(doc, count) {
const pins = [...Array(count).keys()].map(() => make(doc, 'span', { className: 'lock-pin' }));
const shackle = make(doc, 'span', { className: 'lock-shackle' });
const label = make(doc, 'span', { className: 'lock-count', text: 'TESTS' });
const plate = make(doc, 'div', { className: 'lock-pins', children: [label, ...pins] });
const word = make(doc, 'b', { className: 'lock-word', attrs: { 'aria-hidden': 'true' } });
const node = make(doc, 'div', { className: 'lock-padlock', attrs: { role: 'img' }, children: [shackle, plate, word] });
function show(look) {
node.dataset.state = look.state;
node.setAttribute('aria-label', `${look.passed} of ${count} tests passed`);
pins.forEach((pin, index) => { pin.dataset.state = pinState(index, look); });
}
function swell(root, { text, holdMs }) {
const look = { ...wayToMiddle(root.getBoundingClientRect(), node.getBoundingClientRect()), '--hold': `${holdMs}ms` };
for (const [name, value] of Object.entries(look)) node.style.setProperty(name, value);
word.textContent = text;
mark(root, 'data-opens', true);
}
return { node, show, swell };
}
