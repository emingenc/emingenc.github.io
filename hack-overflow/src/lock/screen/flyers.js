import { make, mark } from './dom.js';
const FLIGHT_MS = 140;
const codeOf = (root, id) => [...root.querySelectorAll(`[data-code="${id}"]`)].map((node) => node.querySelector('span'));
function standOf(win, node) {
const { left, top } = node.getBoundingClientRect();
const { fontSize, lineHeight, color } = win.getComputedStyle(node);
return { left, top, fontSize, lineHeight, color };
}
function launch({ doc, root }, { text, start, end }) {
const page = root.getBoundingClientRect();
const flyer = make(doc, 'div', { className: 'lock-flyer', text, attrs: { 'aria-hidden': 'true' } });
const look = {
'--left': `${end.left - page.left}px`, '--top': `${end.top - page.top}px`, '--size': end.fontSize, '--line': end.lineHeight, '--ink': end.color,
'--dx': `${start.left - end.left}px`, '--dy': `${start.top - end.top}px`, '--from': parseFloat(start.fontSize) / parseFloat(end.fontSize),
};
for (const [name, value] of Object.entries(look)) flyer.style.setProperty(name, value);
root.append(flyer);
return flyer;
}
export function createFlyers(parts, { win, calm }, timers) {
const { root } = parts;
let flying = [];
const land = (flyers) => flyers.forEach((flyer) => flyer.remove());
return function fly(moves, paint) {
land(flying);
if (calm) {
paint();
return;
}
const starts = moves.map(({ from }) => standOf(win, codeOf(root, from)[0]));
paint();
const flights = moves.map(({ to, text }, index) => ({ text, start: starts[index], end: standOf(win, codeOf(root, to)[0]) }));
const flyers = flights.map((flight) => launch(parts, flight));
moves.flatMap(({ to }) => codeOf(root, to)).forEach((node) => mark(node, 'data-awaits', true));
flying = flyers;
timers.later(FLIGHT_MS, () => land(flyers));
};
}
